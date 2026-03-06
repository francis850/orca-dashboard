import { NextResponse } from "next/server";
import { safeFetch, checkRateLimit } from "../../lib/security";

interface OilPrice {
  price: number;
  change: number;
  changePercent: number;
  previousClose: number;
}

async function fetchYahooPrice(symbol: string): Promise<OilPrice | null> {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=1d&range=5d`;
    const res = await safeFetch(url, {
      next: { revalidate: 300 },
      headers: { "User-Agent": "OSINT-Dashboard/1.0" },
    }, { timeoutMs: 8000, maxBytes: 1024 * 1024 });

    if (!res.ok) return null;
    const data = await res.json();
    const meta = data?.chart?.result?.[0]?.meta;
    if (!meta) return null;

    const price = meta.regularMarketPrice || 0;

    // Get yesterday's close from the actual daily close array (not chartPreviousClose which is 5 days ago)
    const quotes = data?.chart?.result?.[0]?.indicators?.quote?.[0];
    const closes: (number | null)[] = quotes?.close || [];
    // Filter out nulls and get the second-to-last close (yesterday)
    const validCloses = closes.filter((c: number | null): c is number => c !== null && c !== undefined);
    const previousClose = validCloses.length >= 2
      ? validCloses[validCloses.length - 2]
      : (meta.previousClose || meta.chartPreviousClose || price);

    const change = price - previousClose;
    const changePercent = previousClose > 0 ? (change / previousClose) * 100 : 0;

    return { price: Math.round(price * 100) / 100, change: Math.round(change * 100) / 100, changePercent: Math.round(changePercent * 100) / 100, previousClose: Math.round(previousClose * 100) / 100 };
  } catch {
    return null;
  }
}

export async function GET() {
  const rl = checkRateLimit("oil-price", 20, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limited" }, { status: 429 });
  }

  const [brent, wti, btc] = await Promise.all([
    fetchYahooPrice("BZ=F"),
    fetchYahooPrice("CL=F"),
    fetchYahooPrice("BTC-USD"),
  ]);

  return NextResponse.json({
    btc: btc || { price: 0, change: 0, changePercent: 0, previousClose: 0 },
    brent: brent || { price: 0, change: 0, changePercent: 0, previousClose: 0 },
    wti: wti || { price: 0, change: 0, changePercent: 0, previousClose: 0 },
    timestamp: new Date().toISOString(),
  });
}
