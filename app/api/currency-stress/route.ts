import { NextResponse } from "next/server";
import { safeFetch, checkRateLimit } from "../../lib/security";

interface CurrencyData {
  symbol: string;
  name: string;
  price: number;
  dayChange: number;
  weekChange: number;
  stressLevel: "normal" | "elevated" | "high" | "crisis";
}

const CURRENCIES: { symbol: string; name: string; yahooSymbol: string }[] = [
  { symbol: "IRR", name: "Iranian Rial", yahooSymbol: "IRR=X" },
  { symbol: "TRY", name: "Turkish Lira", yahooSymbol: "TRY=X" },
  { symbol: "IQD", name: "Iraqi Dinar", yahooSymbol: "IQD=X" },
  { symbol: "SAR", name: "Saudi Riyal", yahooSymbol: "SAR=X" },
  { symbol: "AED", name: "UAE Dirham", yahooSymbol: "AED=X" },
  { symbol: "ILS", name: "Israeli Shekel", yahooSymbol: "ILS=X" },
  { symbol: "EGP", name: "Egyptian Pound", yahooSymbol: "EGP=X" },
  { symbol: "RUB", name: "Russian Ruble", yahooSymbol: "RUB=X" },
];

async function fetchCurrency(c: { symbol: string; name: string; yahooSymbol: string }): Promise<CurrencyData | null> {
  try {
    const url = `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(c.yahooSymbol)}?interval=1d&range=5d`;
    const res = await safeFetch(url, {
      next: { revalidate: 600 },
      headers: { "User-Agent": "Mozilla/5.0 (OSINT-Dashboard)" },
    }, { timeoutMs: 8000, maxBytes: 512 * 1024 });

    if (!res.ok) return null;
    const data = await res.json();
    const meta = data?.chart?.result?.[0]?.meta;
    if (!meta) return null;

    const price = meta.regularMarketPrice || 0;
    const quotes = data?.chart?.result?.[0]?.indicators?.quote?.[0];
    const closes: number[] = (quotes?.close || []).filter((v: number | null) => v !== null && v !== undefined);

    const prevClose = closes.length >= 2 ? closes[closes.length - 2] : price;
    const weekOpen = closes.length >= 1 ? closes[0] : price;

    const dayChange = prevClose > 0 ? ((price - prevClose) / prevClose) * 100 : 0;
    const weekChange = weekOpen > 0 ? ((price - weekOpen) / weekOpen) * 100 : 0;

    // For USD/X pairs, positive change = currency weakening (more units per dollar)
    // Stress = rapid weakening
    const absWeek = Math.abs(weekChange);
    const stressLevel: CurrencyData["stressLevel"] = absWeek > 10 ? "crisis" : absWeek > 5 ? "high" : absWeek > 2 ? "elevated" : "normal";

    return {
      symbol: c.symbol,
      name: c.name,
      price: Math.round(price * 10000) / 10000,
      dayChange: Math.round(dayChange * 100) / 100,
      weekChange: Math.round(weekChange * 100) / 100,
      stressLevel,
    };
  } catch {
    return null;
  }
}

export async function GET() {
  const rl = checkRateLimit("currency-stress", 10, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ currencies: [], error: "Rate limited" }, { status: 429 });
  }

  const results = await Promise.all(CURRENCIES.map(fetchCurrency));
  const currencies = results.filter((c): c is CurrencyData => c !== null);

  // Overall stress assessment
  const crisisCount = currencies.filter((c) => c.stressLevel === "crisis").length;
  const highCount = currencies.filter((c) => c.stressLevel === "high").length;
  const overallStress = crisisCount > 0 ? "crisis" : highCount >= 2 ? "high" : highCount > 0 ? "elevated" : "normal";

  const signals: string[] = [];
  for (const c of currencies) {
    if (c.stressLevel === "crisis") signals.push(`${c.name} (${c.symbol}) in crisis — ${c.weekChange > 0 ? "+" : ""}${c.weekChange}% this week`);
    if (c.symbol === "IRR" && c.weekChange > 3) signals.push("Iranian Rial collapsing — regime economic stress");
    if (c.symbol === "TRY" && c.weekChange > 3) signals.push("Turkish Lira weakening — conflict spillover risk");
    if (c.symbol === "RUB" && c.weekChange > 3) signals.push("Russian Ruble weakening — sanctions/conflict impact");
  }

  return NextResponse.json({
    currencies,
    overallStress,
    signals,
    timestamp: new Date().toISOString(),
  });
}
