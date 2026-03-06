import { NextResponse } from "next/server";
import { safeFetch, sanitizeExternalString, checkRateLimit } from "../../lib/security";

// Orca and marine conservation news from GDELT
// Includes: PNW orca news, conservation policy, dam removal, salmon habitat

interface NewsItem {
  title: string;
  url: string;
  source: string;
  date: string;
  category: "sighting" | "conservation" | "salmon" | "policy" | "research" | "incident" | "general";
  tone: number;
}

export async function GET() {
  const rl = checkRateLimit("news", 10, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ articles: [], error: "Rate limited" }, { status: 429 });
  }

  try {
    const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const allArticles: NewsItem[] = [];
    const seen = new Set<string>();

    const queries = [
      { q: '(orca OR "killer whale" OR "southern resident") (puget OR "pacific northwest" OR "salish sea" OR "san juan" OR washington OR british columbia) sourcelang:english', category: "general" as const },
      { q: '(salmon OR chinook OR "dam removal" OR "fish passage" OR "snake river" OR hatchery) (washington OR oregon OR "pacific northwest" OR columbia) sourcelang:english', category: "salmon" as const },
    ];

    for (let i = 0; i < queries.length; i++) {
      if (i > 0) await delay(5500);
      try {
        const url = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(queries[i].q)}&mode=artlist&format=json&maxrecords=15&timespan=168h&sort=datedesc`;
        const res = await safeFetch(url, {
          next: { revalidate: 1800 },
          headers: { "User-Agent": "Orca-Dashboard/1.0" },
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
          let category: NewsItem["category"] = queries[i].category;
          if (/sight|spot|seen|pod|whale watch/.test(titleLower)) category = "sighting";
          else if (/conserv|protect|habitat|endangered|recover/.test(titleLower)) category = "conservation";
          else if (/dam|fish|salmon|hatchery|spawn/.test(titleLower)) category = "salmon";
          else if (/law|bill|policy|congress|governor|epa|noaa/.test(titleLower)) category = "policy";
          else if (/stud|research|scien|university|survey/.test(titleLower)) category = "research";
          else if (/strike|collision|oil|spill|dead|strand/.test(titleLower)) category = "incident";

          const seenDate = String(a.seendate || "");
          const date = seenDate
            ? `${seenDate.slice(0, 4)}-${seenDate.slice(4, 6)}-${seenDate.slice(6, 8)}T${seenDate.slice(9, 11)}:${seenDate.slice(11, 13)}:00Z`
            : new Date().toISOString();

          allArticles.push({
            title,
            url: sanitizeExternalString(String(a.url || ""), 500),
            source: sanitizeExternalString(String(a.domain || ""), 100),
            date,
            category,
            tone: Number(a.tone) || 0,
          });
        }
      } catch { continue; }
    }

    allArticles.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return NextResponse.json({
      articles: allArticles.slice(0, 25),
      total: allArticles.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("News error:", error instanceof Error ? error.message : "Unknown");
    return NextResponse.json({ articles: [], error: "API error" });
  }
}
