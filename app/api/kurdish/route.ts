import { NextResponse } from "next/server";
import { safeFetch, sanitizeExternalString, checkRateLimit } from "../../lib/security";

// Keywords we're tracking in US political rhetoric about Kurds
const SIGNAL_WORDS = {
  pro_autonomy: ["autonomy", "self-determination", "self-govern", "independent", "independence", "sovereignty", "right to", "freedom fighter", "ally", "allies", "partner", "democratic", "justified", "legitimate", "liberat", "proxy", "proxies", "green light", "empower", "support kurd", "backed by"],
  anti_turkey: ["condemn turkey", "sanction turkey", "turkish aggression", "war crime", "ethnic cleansing", "betrayal", "abandon kurd", "turkey threat", "erdogan warn", "ankara threat"],
  pro_turkey: ["turkey ally", "nato partner", "nato ally", "turkish cooperation", "territorial integrity", "pkk terrorist", "security concern", "turkey right"],
  escalation: ["no-fly zone", "safe zone", "arm the kurd", "arm kurd", "weapons to", "military aid", "boots on", "intervention", "recognize kurdistan", "kurdish state", "offensive", "ground force", "ground troop", "advance into", "push into iran", "kurdish offensive"],
};

interface RhetoricEvent {
  title: string;
  url: string;
  source: string;
  date: string;
  tone: number;
  matchedKeywords: string[];
  signal: "pro_autonomy" | "anti_turkey" | "pro_turkey" | "escalation" | "neutral";
}

export async function GET() {
  const rl = checkRateLimit("kurdish", 10, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limited" }, { status: 429 });
  }

  try {
    const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

    // Two GDELT queries: US politicians + Kurdish situation, and Turkey-Kurdish tensions
    const queries = [
      { q: '(Kurdish OR Kurdistan OR Kurds OR Peshmerga) (Congress OR senator OR Pentagon OR White House OR Trump) sourcelang:english', label: "US Political" },
      { q: '(Kurdish autonomy OR Kurdish independence OR arm Kurds OR Kurdish allies OR Kurdish self-determination) sourcelang:english', label: "US-Kurdish Policy" },
      { q: '(Turkey OR Erdogan OR Ankara) (Kurdish OR PKK OR YPG) (attack OR offensive OR condemn OR sanction OR justified) sourcelang:english', label: "Turkey-Kurdish" },
    ];

    const allEvents: RhetoricEvent[] = [];
    const seen = new Set<string>();

    for (let i = 0; i < queries.length; i++) {
      if (i > 0) await delay(5500);
      try {
        const url = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(queries[i].q)}&mode=artlist&format=json&maxrecords=15&timespan=72h&sort=datedesc`;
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

          const titleLower = title.toLowerCase();
          const matchedKeywords: string[] = [];
          let signal: RhetoricEvent["signal"] = "neutral";
          let maxMatches = 0;

          for (const [cat, words] of Object.entries(SIGNAL_WORDS)) {
            const matches = words.filter((w) => titleLower.includes(w));
            if (matches.length > maxMatches) {
              maxMatches = matches.length;
              signal = cat as RhetoricEvent["signal"];
            }
            matchedKeywords.push(...matches);
          }

          const seenDate = String(a.seendate || "");
          const date = seenDate
            ? `${seenDate.slice(0, 4)}-${seenDate.slice(4, 6)}-${seenDate.slice(6, 8)}T${seenDate.slice(9, 11)}:${seenDate.slice(11, 13)}:${seenDate.slice(13, 15)}Z`
            : new Date().toISOString();

          allEvents.push({
            title,
            url: sanitizeExternalString(String(a.url || ""), 500),
            source: sanitizeExternalString(String(a.domain || ""), 50),
            date,
            tone: Number(a.tone) || 0,
            matchedKeywords: [...new Set(matchedKeywords)],
            signal,
          });
        }
      } catch {
        continue;
      }
    }

    // Sort by date descending
    allEvents.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    // Compute signal distribution
    const signalCounts = { pro_autonomy: 0, anti_turkey: 0, pro_turkey: 0, escalation: 0, neutral: 0 };
    for (const e of allEvents) signalCounts[e.signal]++;

    // Keyword frequency across all articles
    const keywordFreq: Record<string, number> = {};
    for (const e of allEvents) {
      for (const kw of e.matchedKeywords) {
        keywordFreq[kw] = (keywordFreq[kw] || 0) + 1;
      }
    }
    const topKeywords = Object.entries(keywordFreq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
      .map(([word, count]) => ({ word, count }));

    // Overall rhetoric direction
    const proKurd = signalCounts.pro_autonomy + signalCounts.escalation;
    const proTurkey = signalCounts.pro_turkey;
    const direction = proKurd > proTurkey * 2 ? "pro-Kurdish shift" :
                      proTurkey > proKurd * 2 ? "pro-Turkey shift" :
                      "mixed signals";

    return NextResponse.json({
      events: allEvents.slice(0, 30),
      count: allEvents.length,
      signalCounts,
      topKeywords,
      direction,
      source: "GDELT Political Rhetoric Analysis",
      period: "72 hours",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Kurdish rhetoric error:", error instanceof Error ? error.message : "Unknown");
    return NextResponse.json({
      events: [],
      count: 0,
      signalCounts: { pro_autonomy: 0, anti_turkey: 0, pro_turkey: 0, escalation: 0, neutral: 0 },
      topKeywords: [],
      direction: "unavailable",
      error: "API error",
      timestamp: new Date().toISOString(),
    });
  }
}
