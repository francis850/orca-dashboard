import { NextResponse } from "next/server";
import { safeFetch, checkRateLimit } from "../../lib/security";

interface TickerData {
  symbol: string;
  name: string;
  sector: string;
  price: number;
  dayChange: number;
  weekChange: number;
  fiftyTwoHigh: number;
  fiftyTwoLow: number;
  nearHigh: boolean;
}

const TICKERS: { symbol: string; name: string; sector: string }[] = [
  // Defense
  { symbol: "LMT", name: "Lockheed Martin", sector: "defense" },
  { symbol: "RTX", name: "Raytheon", sector: "defense" },
  { symbol: "NOC", name: "Northrop Grumman", sector: "defense" },
  { symbol: "GD", name: "General Dynamics", sector: "defense" },
  { symbol: "LHX", name: "L3Harris", sector: "defense" },
  // Energy
  { symbol: "USO", name: "Oil ETF (USO)", sector: "energy" },
  { symbol: "XLE", name: "Energy Select", sector: "energy" },
  { symbol: "XOM", name: "ExxonMobil", sector: "energy" },
  // Risk / Macro
  { symbol: "^VIX", name: "VIX Fear Index", sector: "risk" },
  { symbol: "GLD", name: "Gold ETF", sector: "risk" },
  { symbol: "TLT", name: "20yr Treasury", sector: "risk" },
  { symbol: "UUP", name: "US Dollar", sector: "risk" },
  // Airlines (inverse signal)
  { symbol: "JETS", name: "Airlines ETF", sector: "airlines" },
  // Broad market
  { symbol: "SPY", name: "S&P 500", sector: "market" },
];

async function fetchTicker(symbol: string, name: string, sector: string): Promise<TickerData | null> {
  try {
    const url = `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`;
    const res = await safeFetch(url, {
      next: { revalidate: 300 },
      headers: { "User-Agent": "Mozilla/5.0 (OSINT-Dashboard)" },
    }, { timeoutMs: 8000, maxBytes: 512 * 1024 });

    if (!res.ok) return null;
    const data = await res.json();
    const meta = data?.chart?.result?.[0]?.meta;
    if (!meta) return null;

    const price = meta.regularMarketPrice || 0;
    const fiftyTwoHigh = meta.fiftyTwoWeekHigh || price;
    const fiftyTwoLow = meta.fiftyTwoWeekLow || price;

    const quotes = data?.chart?.result?.[0]?.indicators?.quote?.[0];
    const closes: number[] = (quotes?.close || []).filter((c: number | null) => c !== null && c !== undefined);

    const prevClose = closes.length >= 2 ? closes[closes.length - 2] : price;
    const weekOpen = closes.length >= 1 ? closes[0] : price;

    const dayChange = prevClose > 0 ? ((price - prevClose) / prevClose) * 100 : 0;
    const weekChange = weekOpen > 0 ? ((price - weekOpen) / weekOpen) * 100 : 0;
    const nearHigh = fiftyTwoHigh > 0 && price >= fiftyTwoHigh * 0.95;

    return {
      symbol, name, sector, price: Math.round(price * 100) / 100,
      dayChange: Math.round(dayChange * 100) / 100,
      weekChange: Math.round(weekChange * 100) / 100,
      fiftyTwoHigh: Math.round(fiftyTwoHigh * 100) / 100,
      fiftyTwoLow: Math.round(fiftyTwoLow * 100) / 100,
      nearHigh,
    };
  } catch {
    return null;
  }
}

export async function GET() {
  const rl = checkRateLimit("war-economy", 10, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ tickers: [], error: "Rate limited" }, { status: 429 });
  }

  // Fetch all in parallel (Yahoo allows concurrent requests)
  const results = await Promise.all(
    TICKERS.map((t) => fetchTicker(t.symbol, t.name, t.sector))
  );
  const tickers = results.filter((t): t is TickerData => t !== null);

  // Compute sector averages
  const sectors: Record<string, { dayAvg: number; weekAvg: number; count: number }> = {};
  for (const t of tickers) {
    if (!sectors[t.sector]) sectors[t.sector] = { dayAvg: 0, weekAvg: 0, count: 0 };
    sectors[t.sector].dayAvg += t.dayChange;
    sectors[t.sector].weekAvg += t.weekChange;
    sectors[t.sector].count++;
  }
  for (const s of Object.values(sectors)) {
    if (s.count > 0) { s.dayAvg = Math.round((s.dayAvg / s.count) * 100) / 100; s.weekAvg = Math.round((s.weekAvg / s.count) * 100) / 100; }
  }

  // Divergence signals
  const signals: string[] = [];
  const defDay = sectors.defense?.dayAvg || 0;
  const mktDay = sectors.market?.dayAvg || 0;
  const oilDay = sectors.energy?.dayAvg || 0;
  const vixTicker = tickers.find((t) => t.symbol === "^VIX");

  if (defDay > mktDay + 2) signals.push("Defense outperforming market — smart money positioning for escalation");
  if (defDay < mktDay - 2) signals.push("Defense underperforming — market sees conflict as contained");
  if (oilDay > 5) signals.push("Oil surging — supply disruption being priced in");
  if (vixTicker && vixTicker.dayChange > 10) signals.push("VIX spiking — extreme fear, major event expected");
  if (vixTicker && vixTicker.price > 30) signals.push("VIX above 30 — crisis-level volatility");
  const goldTicker = tickers.find((t) => t.symbol === "GLD");
  if (goldTicker && goldTicker.dayChange > 1.5) signals.push("Gold rallying — flight to safety");
  const jetsTicker = tickers.find((t) => t.symbol === "JETS");
  if (jetsTicker && jetsTicker.dayChange < -3) signals.push("Airlines dumping — travel disruption expected");

  return NextResponse.json({
    tickers,
    sectors,
    signals,
    timestamp: new Date().toISOString(),
  });
}
