import { NextResponse } from "next/server";
import { safeFetch, sanitizeExternalString, checkRateLimit } from "../../lib/security";

interface Restriction {
  title: string;
  url: string;
  source: string;
  date: string;
  location: string;
  type: "closure" | "restriction" | "notam" | "no-fly";
}

function classifyType(title: string): Restriction["type"] {
  const lower = title.toLowerCase();
  if (/no.?fly|prohibited/i.test(lower)) return "no-fly";
  if (/clos(ed|ure|ing)/i.test(lower)) return "closure";
  if (/notam/i.test(lower)) return "notam";
  return "restriction";
}

function extractLocation(title: string): string {
  const locations = [
    "Iran", "Iraq", "Syria", "Turkey", "Persian Gulf", "Hormuz", "Kurdistan",
    "Baghdad", "Tehran", "Damascus", "Ankara", "Erbil", "Basra", "Isfahan",
    "Tabriz", "Mediterranean", "Red Sea", "Gulf of Oman", "Caspian",
  ];
  for (const loc of locations) {
    if (title.toLowerCase().includes(loc.toLowerCase())) return loc;
  }
  return "Middle East";
}

export async function GET() {
  const rl = checkRateLimit("notams", 10, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ restrictions: [], error: "Rate limited" }, { status: 429 });
  }

  try {
    const query = '(NOTAM OR "airspace closure" OR "no-fly zone" OR "flight restriction" OR "airspace restriction" OR "flight ban") (Iran OR Iraq OR Syria OR Turkey OR "Persian Gulf") sourcelang:english';
    const url = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(query)}&mode=artlist&format=json&maxrecords=25&timespan=72h&sort=datedesc`;

    const res = await safeFetch(url, {
      next: { revalidate: 1800 },
      headers: { "User-Agent": "OSINT-Dashboard/1.0" },
    }, { timeoutMs: 10000, maxBytes: 2 * 1024 * 1024 });

    if (!res.ok) {
      return NextResponse.json({ restrictions: [], error: "GDELT unavailable" });
    }

    const data = await res.json();
    const articles = data?.articles || [];
    const restrictions: Restriction[] = [];
    const seen = new Set<string>();

    for (const a of articles) {
      const title = sanitizeExternalString(String(a.title || ""), 300);
      const dedupeKey = title.toLowerCase().slice(0, 50);
      if (seen.has(dedupeKey) || !title) continue;
      seen.add(dedupeKey);

      const seenDate = String(a.seendate || "");
      const date = seenDate
        ? `${seenDate.slice(0, 4)}-${seenDate.slice(4, 6)}-${seenDate.slice(6, 8)}`
        : new Date().toISOString().slice(0, 10);

      restrictions.push({
        title,
        url: sanitizeExternalString(String(a.url || ""), 500),
        source: sanitizeExternalString(String(a.domain || ""), 50),
        date,
        location: extractLocation(title),
        type: classifyType(title),
      });
    }

    return NextResponse.json({
      restrictions: restrictions.slice(0, 20),
      count: restrictions.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("NOTAMs error:", error instanceof Error ? error.message : "Unknown");
    return NextResponse.json({ restrictions: [], error: "API error" });
  }
}
