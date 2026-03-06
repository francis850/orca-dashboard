import { NextResponse } from "next/server";
import { safeFetch, sanitizeExternalString, checkRateLimit } from "../../lib/security";

interface ShippingArticle {
  title: string;
  url: string;
  source: string;
  date: string;
  type: "seizure" | "escort" | "blockade" | "attack" | "general";
}

function classifyType(title: string): ShippingArticle["type"] {
  const lower = title.toLowerCase();
  if (/seiz|detain|captur|impound/i.test(lower)) return "seizure";
  if (/escort|convoy|patrol|navy/i.test(lower)) return "escort";
  if (/blockade|block|clos/i.test(lower)) return "blockade";
  if (/attack|strike|hit|fire|missile|drone/i.test(lower)) return "attack";
  return "general";
}

export async function GET() {
  const rl = checkRateLimit("shipping", 10, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ articles: [], error: "Rate limited" }, { status: 429 });
  }

  try {
    const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const queries = [
      '(tanker OR vessel OR ship OR maritime OR shipping) ("Strait of Hormuz" OR "Persian Gulf" OR "Gulf of Oman") sourcelang:english',
      '(oil tanker OR cargo ship OR naval vessel) (seized OR detained OR attacked OR escort OR blockade) Iran sourcelang:english',
    ];

    const allArticles: ShippingArticle[] = [];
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

          const seenDate = String(a.seendate || "");
          const date = seenDate
            ? `${seenDate.slice(0, 4)}-${seenDate.slice(4, 6)}-${seenDate.slice(6, 8)}`
            : new Date().toISOString().slice(0, 10);

          allArticles.push({
            title,
            url: sanitizeExternalString(String(a.url || ""), 500),
            source: sanitizeExternalString(String(a.domain || ""), 50),
            date,
            type: classifyType(title),
          });
        }
      } catch {
        continue;
      }
    }

    const metrics = {
      incidents: allArticles.length,
      seizures: allArticles.filter((a) => a.type === "seizure").length,
      escorts: allArticles.filter((a) => a.type === "escort").length,
      blockades: allArticles.filter((a) => a.type === "blockade").length,
      attacks: allArticles.filter((a) => a.type === "attack").length,
    };

    const threatLevel = metrics.attacks > 3 || metrics.seizures > 2 ? "critical"
      : metrics.attacks > 1 || metrics.seizures > 0 || metrics.blockades > 1 ? "high"
      : metrics.incidents > 10 ? "elevated" : "normal";

    return NextResponse.json({
      articles: allArticles.slice(0, 20),
      metrics,
      threatLevel,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Shipping error:", error instanceof Error ? error.message : "Unknown");
    return NextResponse.json({ articles: [], metrics: { incidents: 0, seizures: 0, escorts: 0, blockades: 0, attacks: 0 }, threatLevel: "normal", error: "API error" });
  }
}
