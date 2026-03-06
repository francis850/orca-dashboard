import { NextResponse } from "next/server";
import { safeFetch, sanitizeExternalString, sanitizeUrl, checkRateLimit } from "../../lib/security";

interface LiveEvent {
  id: string;
  timestamp: string;
  type: "strike" | "military" | "diplomatic" | "nuclear" | "humanitarian" | "shipping" | "thermal" | "alert" | "breaking";
  source: string;
  title: string;
  detail: string;
  url: string;
  tone: number;
  location: string;
  severity: "info" | "warning" | "critical";
}

// Multiple GDELT queries to catch events as they happen
const EVENT_QUERIES = [
  { query: 'Iran (strike OR missile OR bomb OR attack OR explosion OR military OR troops OR deploy OR IRGC)', label: "Strike/Military", type: "strike" as const },
  { query: 'Iran (nuclear OR enrichment OR IAEA OR Natanz OR Fordow OR uranium)', label: "Nuclear", type: "nuclear" as const },
  { query: 'Iran (diplomat OR negotiate OR ceasefire OR sanction OR treaty)', label: "Diplomatic", type: "diplomatic" as const },
  { query: '(Hormuz OR tanker OR shipping OR humanitarian OR refugee) AND (Iran OR IRGC OR Middle East)', label: "Shipping/Humanitarian", type: "shipping" as const },
];

export async function GET() {
  const rl = checkRateLimit("livefeed", 15, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ events: [], error: "Rate limited" }, { status: 429 });
  }

  try {
    const allEvents: LiveEvent[] = [];
    const seen = new Set<string>();

    // GDELT enforces 5-second rate limit — serialize queries with delays
    const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

    for (let qi = 0; qi < EVENT_QUERIES.length; qi++) {
      const { query, label, type } = EVENT_QUERIES[qi];
      try {
        if (qi > 0) await delay(5500); // 5.5s between requests to stay under GDELT limit

        const url = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(query)}&mode=artlist&format=json&maxrecords=15&timespan=24h&sort=datedesc`;
        const res = await safeFetch(url, {
          next: { revalidate: 120 },
          headers: { "User-Agent": "OSINT-Dashboard/1.0" },
        }, { timeoutMs: 10000, maxBytes: 2 * 1024 * 1024 });

        if (!res.ok) continue;

        const data = await res.json();
        const articles = data?.articles || [];

        for (let i = 0; i < Math.min(articles.length, 12); i++) {
          const a = articles[i] as Record<string, string>;
          const title = sanitizeExternalString(String(a.title || ""), 300);
          const dedupeKey = title.toLowerCase().slice(0, 50);
          if (seen.has(dedupeKey)) continue;
          seen.add(dedupeKey);

          const tone = Number(a.tone) || 0;
          const seenDate = String(a.seendate || "");
          const timestamp = seenDate
            ? `${seenDate.slice(0, 4)}-${seenDate.slice(4, 6)}-${seenDate.slice(6, 8)}T${seenDate.slice(9, 11)}:${seenDate.slice(11, 13)}:${seenDate.slice(13, 15)}Z`
            : new Date().toISOString();

          const severity = tone < -5 ? "critical" as const
            : tone < -2 ? "warning" as const
            : "info" as const;

          // Sub-classify strike/military merged query
          const titleLower = title.toLowerCase();
          let finalType: LiveEvent["type"] = type;
          if (type === "strike") {
            const isMilitary = /\b(troops|deploy|irgc|navy|military|forces|battalion|regiment)\b/i.test(titleLower);
            const isHumanitarian = /\b(civilian|humanitarian|refugee|casualt|aid)\b/i.test(titleLower);
            finalType = isHumanitarian ? "humanitarian" as const : isMilitary ? "military" as const : "strike" as const;
          } else if (type === "shipping") {
            const isHumanitarian = /\b(civilian|humanitarian|refugee|casualt|aid)\b/i.test(titleLower);
            finalType = isHumanitarian ? "humanitarian" as const : "shipping" as const;
          }

          allEvents.push({
            id: `${finalType}-${i}-${Date.now().toString(36)}`,
            timestamp,
            type: finalType,
            source: sanitizeExternalString(String(a.domain || a.source || ""), 50),
            title,
            detail: `via ${label} monitor`,
            url: sanitizeUrl(String(a.url || "")),
            tone,
            location: sanitizeExternalString(String(a.sourcecountry || ""), 30),
            severity,
          });
        }
      } catch {
        continue;
      }
    }

    // Sort by timestamp descending (most recent first)
    allEvents.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    // Detect "breaking" events — articles from last 2 hours with very negative tone
    const twoHoursAgo = Date.now() - 2 * 60 * 60 * 1000;
    const breaking = allEvents.filter(
      (e) => new Date(e.timestamp).getTime() > twoHoursAgo && e.tone < -4
    );
    for (const e of breaking) {
      e.type = "breaking";
      e.severity = "critical";
    }

    // Volume spike detection — if one query returns many results, something is happening
    const typeCounts: Record<string, number> = {};
    for (const e of allEvents) typeCounts[e.type] = (typeCounts[e.type] || 0) + 1;

    return NextResponse.json({
      events: allEvents.slice(0, 60),
      count: allEvents.length,
      breakingCount: breaking.length,
      typeCounts,
      sources: [...new Set(allEvents.map((e) => e.source))].length,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Live feed error:", error instanceof Error ? error.message : "Unknown");
    return NextResponse.json({ events: [], error: "Live feed unavailable" });
  }
}
