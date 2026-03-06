import { NextResponse } from "next/server";
import { safeFetch, checkRateLimit } from "../../lib/security";

interface TonePoint {
  date: string;
  avgTone: number;
  articleCount: number;
}

async function fetchTimeline(query: string): Promise<TonePoint[]> {
  try {
    const url = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(query)}&mode=timelinetone&format=json&timespan=7d`;
    const res = await safeFetch(url, {
      next: { revalidate: 3600 },
      headers: { "User-Agent": "OSINT-Dashboard/1.0" },
    }, { timeoutMs: 10000, maxBytes: 2 * 1024 * 1024 });

    if (!res.ok) return [];
    const data = await res.json();
    const timeline = data?.timeline?.[0]?.data || [];

    return timeline.map((p: { date: string; value: number; norm?: number }) => ({
      date: p.date || "",
      avgTone: Math.round((p.value || 0) * 100) / 100,
      articleCount: Math.round(p.norm || 0),
    }));
  } catch {
    return [];
  }
}

export async function GET() {
  const rl = checkRateLimit("sentiment", 10, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ overall: [], military: [], error: "Rate limited" }, { status: 429 });
  }

  const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

  const overall = await fetchTimeline("Iran conflict sourcelang:english");
  await delay(5500);
  const military = await fetchTimeline("Iran (strike OR attack OR bomb OR missile) sourcelang:english");

  // Determine trend
  const recentOverall = overall.slice(-3);
  const earlierOverall = overall.slice(0, 3);
  const recentAvg = recentOverall.length > 0 ? recentOverall.reduce((s, p) => s + p.avgTone, 0) / recentOverall.length : 0;
  const earlierAvg = earlierOverall.length > 0 ? earlierOverall.reduce((s, p) => s + p.avgTone, 0) / earlierOverall.length : 0;

  const trend = recentAvg < earlierAvg - 1 ? "worsening" : recentAvg > earlierAvg + 1 ? "improving" : "stable";

  return NextResponse.json({
    overall,
    military,
    trend,
    timestamp: new Date().toISOString(),
  });
}
