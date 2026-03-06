import { NextResponse } from "next/server";
import { safeFetch, checkRateLimit } from "../../lib/security";

interface TensionData {
  pair: string;
  score: number;
  trend: "rising" | "falling" | "stable";
  articles: number;
  lastUpdate: string;
}

const VALID_MODES = ["tension", "articles", "timeline"] as const;

export async function GET(request: Request) {
  const rl = checkRateLimit("gdelt", 20, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limited" }, { status: 429 });
  }

  const { searchParams } = new URL(request.url);
  const rawMode = searchParams.get("mode") || "tension";

  // Whitelist validation on mode param
  if (!VALID_MODES.includes(rawMode as typeof VALID_MODES[number])) {
    return NextResponse.json({ error: "Invalid mode" }, { status: 400 });
  }
  const mode = rawMode as typeof VALID_MODES[number];

  try {
    if (mode === "tension") return await getTensionData();
    if (mode === "articles") return await getArticles();
    if (mode === "timeline") return await getTimeline();
    return NextResponse.json({ error: "Invalid mode" }, { status: 400 });
  } catch (error) {
    console.error("GDELT error:", error instanceof Error ? error.message : "Unknown");
    return NextResponse.json({ error: "GDELT API error" }, { status: 500 });
  }
}

// All GDELT queries are hardcoded — no user input reaches the URL
const TENSION_PAIRS = [
  { pair: "USA-Iran", query: '"United States" Iran (conflict OR strike OR war OR military)' },
  { pair: "Israel-Iran", query: "Israel Iran (strike OR attack OR war OR nuclear)" },
  { pair: "Turkey-Kurds", query: "Turkey (Kurdish OR PKK OR PJAK OR Kurdistan)" },
  { pair: "Iran-Azerbaijan", query: "Iran Azerbaijan (drone OR attack OR border)" },
  { pair: "Iran-Kurdish", query: "Iran (Kurdish rebellion OR CPFIK OR PJAK OR offensive)" },
  { pair: "NATO-Iran", query: "NATO Iran (missile OR intercept OR Turkey)" },
];

async function getTensionData() {
  const tensionResults: TensionData[] = [];
  const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

  for (let i = 0; i < TENSION_PAIRS.length; i++) {
    const { pair, query } = TENSION_PAIRS[i];
    if (i > 0) await delay(5500); // GDELT enforces 5s rate limit
    try {
      const url = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(query)}&mode=tonechart&format=json&timespan=7d`;
      const res = await safeFetch(url, { next: { revalidate: 3600 } }, { timeoutMs: 10000, maxBytes: 2 * 1024 * 1024 });

      if (res.ok) {
        const data = await res.json();
        // tonechart is a histogram: { bin: tone_value, count: article_count }
        // Negative bins = negative tone (conflict), positive = positive tone
        const tones: { bin: number; count: number }[] = data?.tonechart || [];
        const totalArticles = tones.reduce((sum, t) => sum + (Number(t.count) || 0), 0);

        if (totalArticles > 0) {
          // Weighted average tone
          const weightedTone = tones.reduce((sum, t) => sum + (Number(t.bin) || 0) * (Number(t.count) || 0), 0) / totalArticles;
          // Proportion of negative-tone articles (tension indicator)
          const negativeCount = tones.filter(t => (Number(t.bin) || 0) < -1).reduce((sum, t) => sum + (Number(t.count) || 0), 0);
          const negativePct = negativeCount / totalArticles;

          // Score: combine weighted tone and negative proportion
          // More negative tone + higher negative % = higher tension
          const toneScore = Math.min(100, Math.max(0, 50 + (weightedTone * -5)));
          const negScore = negativePct * 100;
          const score = Math.round(toneScore * 0.6 + negScore * 0.4);

          // Trend: based on skew of the histogram
          const veryNegCount = tones.filter(t => (Number(t.bin) || 0) < -5).reduce((sum, t) => sum + (Number(t.count) || 0), 0);
          const veryNegPct = veryNegCount / totalArticles;
          const trend = veryNegPct > 0.3 ? "rising" : negativePct < 0.3 ? "falling" : "stable";

          tensionResults.push({ pair, score, trend, articles: totalArticles, lastUpdate: new Date().toISOString() });
        } else {
          tensionResults.push({ pair, score: 50, trend: "stable", articles: 0, lastUpdate: new Date().toISOString() });
        }
      } else {
        tensionResults.push({ pair, score: 75, trend: "stable", articles: 0, lastUpdate: new Date().toISOString() });
      }
    } catch {
      tensionResults.push({ pair, score: 75, trend: "stable", articles: 0, lastUpdate: new Date().toISOString() });
    }
  }

  return NextResponse.json({ tensions: tensionResults, source: "GDELT Global Knowledge Graph", timestamp: new Date().toISOString() });
}

async function getArticles() {
  const query = "Iran (war OR strike OR Kurdish OR PJAK OR nuclear OR missile)";
  const url = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(query)}&mode=artlist&format=json&maxrecords=30&timespan=24h&sort=datedesc`;

  const res = await safeFetch(url, { next: { revalidate: 300 } }, { timeoutMs: 8000, maxBytes: 2 * 1024 * 1024 });
  if (!res.ok) return NextResponse.json({ articles: [], error: "GDELT articles unavailable" });

  const data = await res.json();
  const articles = (data?.articles || []).slice(0, 30).map((a: Record<string, string>) => ({
    title: String(a.title || "").slice(0, 300),
    url: a.url || "",
    source: String(a.domain || a.source || "").slice(0, 100),
    date: a.seendate || "",
    tone: Number(a.tone) || 0,
    domain: String(a.domain || "").slice(0, 100),
  }));

  return NextResponse.json({ articles, count: articles.length, source: "GDELT DOC API", timestamp: new Date().toISOString() });
}

async function getTimeline() {
  const query = "Iran (war OR strike OR conflict)";
  const url = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(query)}&mode=timelinevol&format=json&timespan=7d`;

  const res = await safeFetch(url, { next: { revalidate: 1800 } }, { timeoutMs: 8000, maxBytes: 2 * 1024 * 1024 });
  if (!res.ok) return NextResponse.json({ timeline: [], error: "GDELT timeline unavailable" });

  const data = await res.json();
  return NextResponse.json({ timeline: data?.timeline || [], source: "GDELT Volume Timeline", timestamp: new Date().toISOString() });
}
