import { NextResponse } from "next/server";
import { safeFetch, sanitizeExternalString, checkRateLimit } from "../../lib/security";

interface Article {
  title: string;
  url: string;
  source: string;
  pubDate: string;
  relevanceScore: number;
}

const FEEDS = [
  { name: "Daily Sabah", url: "https://www.dailysabah.com/rssFeed/diplomacy" },
  { name: "TRT World", url: "https://www.trtworld.com/rss/news.xml" },
  { name: "Anadolu Agency", url: "https://www.aa.com.tr/en/rss/default?cat=politics" },
];

const KEYWORDS = /iran|turkey|nato|strait|hormuz|kurdi|pkk|syria|airspace|military|war|conflict|missile|drone|erdogan|ankara|tehran|irgc|nuclear|sanction/i;

function parseRSS(xml: string, source: string): Article[] {
  const articles: Article[] = [];
  const items = xml.split(/<item[^>]*>/i).slice(1);

  for (const item of items.slice(0, 30)) {
    const titleMatch = item.match(/<title[^>]*>(?:<!\[CDATA\[)?([^<]*?)(?:\]\]>)?<\/title>/i);
    const linkMatch = item.match(/<link[^>]*>(?:<!\[CDATA\[)?([^<]*?)(?:\]\]>)?<\/link>/i);
    const dateMatch = item.match(/<pubDate[^>]*>([^<]*?)<\/pubDate>/i);

    if (!titleMatch) continue;
    const title = sanitizeExternalString(titleMatch[1].trim(), 300);
    const url = sanitizeExternalString((linkMatch?.[1] || "").trim(), 500);
    const pubDate = dateMatch?.[1]?.trim() || "";

    // Count keyword matches for relevance
    const words = title.toLowerCase();
    const matches = (words.match(KEYWORDS) || []).length;
    if (matches === 0) continue;

    articles.push({ title, url, source, pubDate, relevanceScore: matches });
  }
  return articles;
}

export async function GET() {
  const rl = checkRateLimit("turkish-media", 10, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ articles: [], error: "Rate limited" }, { status: 429 });
  }

  const allArticles: Article[] = [];

  for (const feed of FEEDS) {
    try {
      const res = await safeFetch(feed.url, {
        next: { revalidate: 900 },
        headers: { "User-Agent": "OSINT-Dashboard/1.0" },
      }, { timeoutMs: 8000, maxBytes: 2 * 1024 * 1024 });

      if (!res.ok) continue;
      const xml = await res.text();
      allArticles.push(...parseRSS(xml, feed.name));
    } catch {
      continue;
    }
  }

  // Sort by relevance then date
  allArticles.sort((a, b) => b.relevanceScore - a.relevanceScore);

  return NextResponse.json({
    articles: allArticles.slice(0, 20),
    count: allArticles.length,
    sources: FEEDS.map((f) => f.name),
    timestamp: new Date().toISOString(),
  });
}
