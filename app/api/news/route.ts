import { NextResponse } from "next/server";
import { safeFetch, safeReadText, sanitizeExternalString, sanitizeUrl, checkRateLimit } from "../../lib/security";

interface NewsItem {
  title: string;
  url: string;
  source: string;
  published: string;
  category: "strike" | "diplomatic" | "kurdish" | "nuclear" | "humanitarian" | "general";
}

// Hardcoded feed URLs — never from user input
const RSS_FEEDS = [
  { url: "https://www.aljazeera.com/xml/rss/all.xml", source: "Al Jazeera" },
  { url: "https://rss.nytimes.com/services/xml/rss/nyt/MiddleEast.xml", source: "NYT Middle East" },
  { url: "https://feeds.bbci.co.uk/news/world/middle_east/rss.xml", source: "BBC Middle East" },
  { url: "https://www.iranintl.com/en/feed", source: "Iran International" },
];

const IRAN_KEYWORDS = [
  "iran", "tehran", "irgc", "kurdish", "kurdistan", "pjak", "cpfik",
  "natanz", "fordow", "strait of hormuz", "turkey", "erdogan", "azerbaijan",
  "nakhchivan", "strike", "missile", "nuclear", "hegseth", "rubio",
];

function categorize(title: string): NewsItem["category"] {
  const lower = title.toLowerCase();
  if (/strike|bomb|missile|attack|intercept|shoot|destroy/.test(lower)) return "strike";
  if (/diplom|negotiat|ceasefire|peace|sanction|rubio|erdogan/.test(lower)) return "diplomatic";
  if (/kurd|pkk|pjak|cpfik|peshmerga|barzani/.test(lower)) return "kurdish";
  if (/nuclear|natanz|fordow|enrichment|uranium|centrifuge/.test(lower)) return "nuclear";
  if (/refugee|humanitarian|civilian|casualt|displaced/.test(lower)) return "humanitarian";
  return "general";
}

function isIranRelated(title: string): boolean {
  const lower = title.toLowerCase();
  return IRAN_KEYWORDS.some((kw) => lower.includes(kw));
}

function parseRSS(xml: string, source: string): NewsItem[] {
  const items: NewsItem[] = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  let match;
  let count = 0;

  while ((match = itemRegex.exec(xml)) !== null && count < 100) {
    count++;
    const item = match[1];
    const rawTitle = item.match(/<title><!\[CDATA\[(.*?)\]\]>/)?.[1]
      || item.match(/<title>(.*?)<\/title>/)?.[1]
      || "";
    const rawLink = item.match(/<link>(.*?)<\/link>/)?.[1] || "";
    const rawDate = item.match(/<pubDate>(.*?)<\/pubDate>/)?.[1] || "";

    // Sanitize all extracted values
    const cleanTitle = sanitizeExternalString(rawTitle.replace(/<[^>]*>/g, ""), 300);
    const cleanUrl = sanitizeUrl(rawLink);
    const cleanDate = sanitizeExternalString(rawDate, 50);

    if (cleanTitle && cleanUrl && isIranRelated(cleanTitle)) {
      items.push({
        title: cleanTitle,
        url: cleanUrl,
        source,
        published: cleanDate ? new Date(cleanDate).toISOString() : new Date().toISOString(),
        category: categorize(cleanTitle),
      });
    }
  }

  return items;
}

export async function GET() {
  const rl = checkRateLimit("news", 30, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ articles: [], error: "Rate limited" }, { status: 429 });
  }

  try {
    const allItems: NewsItem[] = [];

    const feedPromises = RSS_FEEDS.map(async (feed) => {
      try {
        const res = await safeFetch(feed.url, {
          next: { revalidate: 300 },
          headers: { "User-Agent": "OSINT-Dashboard/1.0" },
        }, { timeoutMs: 8000, maxBytes: 2 * 1024 * 1024 });

        if (res.ok) {
          const xml = await safeReadText(res, 2 * 1024 * 1024);
          return parseRSS(xml, feed.source);
        }
      } catch {
        // Feed unavailable, skip
      }
      return [];
    });

    const results = await Promise.all(feedPromises);
    results.forEach((items) => allItems.push(...items));

    allItems.sort((a, b) => new Date(b.published).getTime() - new Date(a.published).getTime());

    const seen = new Set<string>();
    const deduped = allItems.filter((item) => {
      const key = item.title.toLowerCase().slice(0, 60);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    return NextResponse.json({
      articles: deduped.slice(0, 50),
      count: deduped.length,
      sources: RSS_FEEDS.map((f) => f.source),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("News aggregation error:", error instanceof Error ? error.message : "Unknown");
    return NextResponse.json({ articles: [], error: "News feeds unavailable" });
  }
}
