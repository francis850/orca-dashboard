import { NextResponse } from "next/server";
import { safeFetch, sanitizeExternalString, checkRateLimit } from "../../lib/security";

interface HormuzStatus {
  threatLevel: "normal" | "elevated" | "high" | "critical";
  articleCount: number;
  avgTone: number;
  recentHeadlines: { title: string; url: string; tone: number }[];
  oilMentions: number;
  militaryMentions: number;
  blockadeMentions: number;
  oilPriceSignal: string;
  timestamp: string;
}

export async function GET() {
  const rl = checkRateLimit("hormuz", 10, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limited" }, { status: 429 });
  }

  try {
    // Use GDELT — broader query to catch more articles
    const query = '(Hormuz OR "Strait of Hormuz") (blockade OR shipping OR tanker OR oil OR naval OR IRGC OR closed OR surge) sourcelang:english';
    const url = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(query)}&mode=artlist&format=json&maxrecords=30&timespan=72h&sort=datedesc`;

    const res = await safeFetch(url, {
      next: { revalidate: 1800 },
      headers: { "User-Agent": "OSINT-Dashboard/1.0" },
    }, { timeoutMs: 10000, maxBytes: 2 * 1024 * 1024 });

    if (!res.ok) {
      return NextResponse.json(buildFallback("API unavailable"));
    }

    const data = await res.json();
    const articles = data?.articles || [];
    const count = articles.length;

    // Parse articles
    const headlines = articles.slice(0, 10).map((a: Record<string, string>) => ({
      title: sanitizeExternalString(String(a.title || ""), 200),
      url: sanitizeExternalString(String(a.url || ""), 500),
      tone: Number(a.tone) || 0,
    }));

    // Compute aggregate tone
    const tones = articles.map((a: Record<string, string>) => Number(a.tone) || 0);
    const avgTone = tones.length > 0 ? tones.reduce((s: number, t: number) => s + t, 0) / tones.length : 0;

    // Count specific keywords for threat assessment
    const allText = articles.map((a: Record<string, string>) => (String(a.title || "") + " " + String(a.socialimage || "")).toLowerCase()).join(" ");
    const oilMentions = (allText.match(/\boil\b|tanker|crude|petroleum|lng|barrel|brent|wti/g) || []).length;
    const militaryMentions = (allText.match(/navy|military|irgc|warship|destroyer|carrier|intercept|seize|patrol/g) || []).length;
    const blockadeMentions = (allText.match(/blockade|closed?|restrict|shut|block|denied access|passage/g) || []).length;
    const oilPriceSignal = (allText.match(/surge|soar|spike|jump|rise|rally/g) || []).length > 2 ? "surging" :
                            (allText.match(/fall|drop|crash|plunge/g) || []).length > 2 ? "falling" : "volatile";

    // Determine threat level — more sensitive thresholds
    let threatLevel: HormuzStatus["threatLevel"] = "normal";
    if (blockadeMentions > 3 || (count > 15 && militaryMentions > 5)) threatLevel = "critical";
    else if (count > 8 && (militaryMentions > 2 || blockadeMentions > 1 || avgTone < -3)) threatLevel = "high";
    else if (count > 3 && (militaryMentions > 0 || avgTone < -1.5)) threatLevel = "elevated";
    // If we have articles at all about Hormuz during an active conflict, minimum elevated
    if (count > 0 && threatLevel === "normal") threatLevel = "elevated";

    const status: HormuzStatus = {
      threatLevel,
      articleCount: count,
      avgTone: Math.round(avgTone * 100) / 100,
      recentHeadlines: headlines,
      oilMentions,
      militaryMentions,
      blockadeMentions,
      oilPriceSignal,
      timestamp: new Date().toISOString(),
    };

    return NextResponse.json({
      ...status,
      source: "GDELT Strait of Hormuz Monitor",
      period: "72 hours",
    });
  } catch (error) {
    console.error("Hormuz error:", error instanceof Error ? error.message : "Unknown");
    return NextResponse.json(buildFallback("API error"));
  }
}

function buildFallback(error: string) {
  return {
    threatLevel: "elevated" as const, // Default elevated during active conflict
    articleCount: 0,
    avgTone: 0,
    recentHeadlines: [],
    oilMentions: 0,
    militaryMentions: 0,
    blockadeMentions: 0,
    oilPriceSignal: "unknown",
    error,
    source: "GDELT Strait of Hormuz Monitor",
    timestamp: new Date().toISOString(),
  };
}
