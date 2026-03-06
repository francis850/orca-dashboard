import { NextResponse } from "next/server";
import { safeFetch, sanitizeExternalString, checkRateLimit } from "../../lib/security";

// Monitor public Telegram channels via their web preview (no API key needed)
// These channels often break news 10-30 min before English media

interface TelegramPost {
  channel: string;
  channelName: string;
  text: string;
  date: string;
  url: string;
  hasMedia: boolean;
  relevanceScore: number;
}

const CHANNELS: { handle: string; name: string; lang: string }[] = [
  { handle: "Iran_intl_en", name: "Iran Intl (EN)", lang: "en" },
  { handle: "IsraelRadar_com", name: "Israel Radar", lang: "en" },
  { handle: "inabornintel", name: "Intel Born", lang: "en" },
  { handle: "CalibreObscura", name: "Calibre Obscura", lang: "en" },
  { handle: "AuroraIntel", name: "Aurora Intel", lang: "en" },
  { handle: "TheIntelLab", name: "Intel Lab", lang: "en" },
  { handle: "sentdefender", name: "Sentdefender", lang: "en" },
  { handle: "Faboringinal", name: "FABI OSINT", lang: "en" },
];

const CONFLICT_KEYWORDS = /strike|attack|missile|drone|bomb|intercept|shoot.?down|scrambl|launch|explosion|siren|alert|casualt|killed|wounded|deploy|mobiliz|nuclear|enrichment|irgc|idf|centcom|escalat|ceasefire|negotiat|retreat|surrender|blockade|seiz/i;

async function scrapeChannel(handle: string, name: string): Promise<TelegramPost[]> {
  try {
    const url = `https://t.me/s/${handle}`;
    const res = await safeFetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; OSINT-Dashboard)" },
    }, { timeoutMs: 8000, maxBytes: 2 * 1024 * 1024 });

    if (!res.ok) return [];
    const html = await res.text();

    const posts: TelegramPost[] = [];
    // Extract messages from the public preview page
    const messageBlocks = html.split('tgme_widget_message_wrap').slice(1, 11); // last 10 posts

    for (const block of messageBlocks) {
      // Extract text
      const textMatch = block.match(/tgme_widget_message_text[^>]*>([\s\S]*?)<\/div>/);
      if (!textMatch) continue;

      // Strip HTML tags
      let text = textMatch[1].replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").trim();
      text = sanitizeExternalString(text, 500);
      if (!text || text.length < 10) continue;

      // Extract date
      const dateMatch = block.match(/datetime="([^"]+)"/);
      const date = dateMatch ? dateMatch[1] : "";

      // Extract post ID for link
      const idMatch = block.match(/data-post="([^"]+)"/);
      const postId = idMatch ? idMatch[1] : `${handle}/0`;

      // Check for media
      const hasMedia = block.includes("tgme_widget_message_photo") || block.includes("tgme_widget_message_video");

      // Relevance scoring
      const matches = text.match(CONFLICT_KEYWORDS);
      const relevanceScore = matches ? matches.length : 0;

      posts.push({
        channel: handle,
        channelName: name,
        text,
        date,
        url: `https://t.me/${postId}`,
        hasMedia,
        relevanceScore,
      });
    }

    return posts;
  } catch {
    return [];
  }
}

export async function GET() {
  const rl = checkRateLimit("telegram", 10, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ posts: [], error: "Rate limited" }, { status: 429 });
  }

  const allPosts: TelegramPost[] = [];
  const channelStatus: Record<string, number> = {};

  // Scrape channels sequentially to avoid rate limiting
  for (const ch of CHANNELS) {
    const posts = await scrapeChannel(ch.handle, ch.name);
    channelStatus[ch.name] = posts.length;
    // Only keep conflict-relevant posts
    const relevant = posts.filter((p) => p.relevanceScore > 0);
    allPosts.push(...relevant);
  }

  // Sort by relevance then date
  allPosts.sort((a, b) => {
    if (b.relevanceScore !== a.relevanceScore) return b.relevanceScore - a.relevanceScore;
    return new Date(b.date).getTime() - new Date(a.date).getTime();
  });

  return NextResponse.json({
    posts: allPosts.slice(0, 30),
    totalScanned: Object.values(channelStatus).reduce((a, b) => a + b, 0),
    channelStatus,
    channels: CHANNELS.length,
    timestamp: new Date().toISOString(),
  });
}
