import { NextResponse } from "next/server";
import { safeFetch, sanitizeExternalString, checkRateLimit } from "../../lib/security";

interface CasualtyReport {
  title: string;
  url: string;
  source: string;
  date: string;
  extractedNumber: number;
  context: string;
  side: "iran" | "us_coalition" | "civilian" | "unknown";
}

// Regex patterns to extract casualty numbers from headlines
const CASUALTY_PATTERNS = [
  /(\d[\d,]*)\s*(?:killed|dead|died|casualties|fatalities|slain|perished)/i,
  /(?:killed|dead|died|casualties|fatalities|slain)\s*(?:at least\s*)?(\d[\d,]*)/i,
  /(?:at least|over|more than|nearly|approximately|up to)\s*(\d[\d,]*)\s*(?:killed|dead|died|people|victims|casualties)/i,
  /death\s*toll\s*(?:reaches?|rises?\s*to|hits?|at)\s*(\d[\d,]*)/i,
  /(\d[\d,]*)\s*(?:wounded|injured|hurt)/i,
];

function extractCasualties(title: string): { number: number; context: string } | null {
  for (const pattern of CASUALTY_PATTERNS) {
    const match = title.match(pattern);
    if (match) {
      const num = parseInt(match[1].replace(/,/g, ""), 10);
      if (num > 0 && num < 1000000) {
        return { number: num, context: match[0] };
      }
    }
  }
  return null;
}

function classifySide(title: string): CasualtyReport["side"] {
  const lower = title.toLowerCase();
  if (/civilian|school|hospital|child|women|refugee|residential/i.test(lower)) return "civilian";
  if (/iranian|irgc|tehran|iran/i.test(lower) && /kill|dead|casualt/i.test(lower)) return "iran";
  if (/american|us |u\.s\.|soldier|marine|troop|coalition|israeli/i.test(lower) && /kill|dead|casualt/i.test(lower)) return "us_coalition";
  return "unknown";
}

export async function GET() {
  const rl = checkRateLimit("casualties", 10, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ reports: [], error: "Rate limited" }, { status: 429 });
  }

  try {
    const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

    const queries = [
      'Iran (killed OR dead OR casualties OR death toll OR fatalities) sourcelang:english',
      'Iran (civilian OR school OR hospital) (killed OR dead OR wounded) sourcelang:english',
      '(US troops OR American soldiers OR coalition forces) (killed OR dead OR wounded) Iran sourcelang:english',
    ];

    const allReports: CasualtyReport[] = [];
    const seen = new Set<string>();

    for (let i = 0; i < queries.length; i++) {
      if (i > 0) await delay(5500);
      try {
        const url = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(queries[i])}&mode=artlist&format=json&maxrecords=20&timespan=72h&sort=datedesc`;
        const res = await safeFetch(url, {
          next: { revalidate: 1800 },
          headers: { "User-Agent": "OSINT-Dashboard/1.0" },
        }, { timeoutMs: 10000, maxBytes: 2 * 1024 * 1024 });

        if (!res.ok) continue;
        const data = await res.json();
        const articles = data?.articles || [];

        for (const a of articles) {
          const title = sanitizeExternalString(String(a.title || ""), 300);
          const dedupeKey = title.toLowerCase().slice(0, 50);
          if (seen.has(dedupeKey) || !title) continue;
          seen.add(dedupeKey);

          const extracted = extractCasualties(title);
          if (!extracted) continue;

          const seenDate = String(a.seendate || "");
          const date = seenDate
            ? `${seenDate.slice(0, 4)}-${seenDate.slice(4, 6)}-${seenDate.slice(6, 8)}`
            : new Date().toISOString().slice(0, 10);

          allReports.push({
            title,
            url: sanitizeExternalString(String(a.url || ""), 500),
            source: sanitizeExternalString(String(a.domain || ""), 50),
            date,
            extractedNumber: extracted.number,
            context: extracted.context,
            side: classifySide(title),
          });
        }
      } catch {
        continue;
      }
    }

    // Sort by extracted number descending (biggest incidents first)
    allReports.sort((a, b) => b.extractedNumber - a.extractedNumber);

    // Aggregate totals by side (deduplicated best-effort)
    const totals = { iran: 0, us_coalition: 0, civilian: 0, unknown: 0 };
    const countedEvents = new Set<string>();
    for (const r of allReports) {
      // Deduplicate by similar numbers + same day to avoid double-counting the same event
      const eventKey = `${r.side}-${r.date}-${Math.round(r.extractedNumber / 10) * 10}`;
      if (countedEvents.has(eventKey)) continue;
      countedEvents.add(eventKey);
      totals[r.side] += r.extractedNumber;
    }

    return NextResponse.json({
      reports: allReports.slice(0, 30),
      count: allReports.length,
      totals,
      disclaimer: "Numbers extracted from headlines via NLP. May include duplicates, exaggerations, or unverified claims. Cross-reference with official sources.",
      source: "GDELT Casualty Extraction",
      period: "72 hours",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Casualties error:", error instanceof Error ? error.message : "Unknown");
    return NextResponse.json({ reports: [], totals: { iran: 0, us_coalition: 0, civilian: 0, unknown: 0 }, error: "API error" });
  }
}
