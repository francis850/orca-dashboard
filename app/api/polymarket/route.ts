import { NextResponse } from "next/server";
import { safeFetch, sanitizeExternalString, checkRateLimit } from "../../lib/security";

interface MarketData {
  id: string;
  question: string;
  probability: number;
  volume: number;
  lastUpdate: string;
  category: string;
  source: "manifold" | "polymarket";
  url: string;
}

// Manifold Markets search terms — free API, great geopolitical coverage
const MANIFOLD_SEARCHES = [
  "iran war",
  "iran nuclear",
  "israel iran",
  "hormuz",
  "iran ceasefire",
  "middle east conflict",
];

function categorizeMarket(question: string): string {
  const lower = question.toLowerCase();
  if (lower.includes("nuclear") || lower.includes("enrichment")) return "nuclear";
  if (lower.includes("ceasefire") || lower.includes("peace") || lower.includes("negotiat")) return "diplomatic";
  if (lower.includes("oil") || lower.includes("hormuz") || lower.includes("crude")) return "energy";
  if (lower.includes("regime") || lower.includes("civil war") || lower.includes("government")) return "regime";
  if (lower.includes("strike") || lower.includes("attack") || lower.includes("military") || lower.includes("war")) return "military";
  return "general";
}

export async function GET() {
  const rl = checkRateLimit("polymarket", 20, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ markets: [], error: "Rate limited" }, { status: 429 });
  }

  try {
    const allMarkets: MarketData[] = [];
    const seen = new Set<string>();

    // Primary: Manifold Markets (free, open API, good conflict coverage)
    for (const term of MANIFOLD_SEARCHES) {
      try {
        const url = `https://api.manifold.markets/v0/search-markets?term=${encodeURIComponent(term)}&limit=10&sort=liquidity`;
        const res = await safeFetch(url, {
          next: { revalidate: 300 },
          headers: { "User-Agent": "OSINT-Dashboard/1.0" },
        }, { timeoutMs: 8000, maxBytes: 1024 * 1024 });

        if (!res.ok) continue;
        const data = await res.json();
        const markets = Array.isArray(data) ? data : [];

        for (const m of markets) {
          const id = String(m.id || "");
          if (seen.has(id)) continue;

          const question = sanitizeExternalString(String(m.question || ""), 300);
          // Filter: must be binary (YES/NO) and related to Iran/ME conflict
          if (!question || m.outcomeType !== "BINARY") continue;
          const lower = question.toLowerCase();
          const relevant = ["iran", "israel", "hormuz", "nuclear", "tehran", "irgc", "hezbollah", "houthi", "ceasefire"].some((k) => lower.includes(k));
          if (!relevant) continue;

          // Skip stale/resolved markets (2023, 2024 in title or resolved)
          if (/\b202[0-4]\b/.test(question) || m.isResolved) continue;
          // Skip markets with no recent activity (>30 days)
          const lastBet = m.lastBetTime || m.lastUpdatedTime || 0;
          const daysSinceActivity = (Date.now() - lastBet) / (1000 * 60 * 60 * 24);
          if (daysSinceActivity > 30) continue;

          seen.add(id);
          const prob = typeof m.probability === "number" ? m.probability * 100 : 0;
          const vol = typeof m.volume === "number" ? m.volume : 0;

          allMarkets.push({
            id,
            question,
            probability: Math.max(0, Math.min(100, Math.round(prob))),
            volume: Math.round(vol),
            lastUpdate: sanitizeExternalString(String(m.lastUpdatedTime || m.createdTime || ""), 30),
            category: categorizeMarket(question),
            source: "manifold",
            url: `https://manifold.markets/${sanitizeExternalString(String(m.creatorUsername || ""), 50)}/${sanitizeExternalString(String(m.slug || ""), 100)}`,
          });
        }
      } catch {
        // Skip failed search
      }
    }

    // Secondary: Polymarket (limited Iran coverage but high-volume when available)
    try {
      const polyUrl = "https://gamma-api.polymarket.com/markets?closed=false&limit=100";
      const polyRes = await safeFetch(polyUrl, {
        next: { revalidate: 300 },
        headers: { "User-Agent": "OSINT-Dashboard/1.0" },
      }, { timeoutMs: 8000, maxBytes: 2 * 1024 * 1024 });

      if (polyRes.ok) {
        const polyData = await polyRes.json();
        const markets = Array.isArray(polyData) ? polyData : [];

        for (const m of markets) {
          const question = sanitizeExternalString(String(m.question || ""), 300);
          const lower = question.toLowerCase();
          const relevant = ["iran", "israel", "nuclear", "hormuz", "ceasefire", "middle east"].some((k) => lower.includes(k));
          if (!relevant) continue;

          const id = `poly-${sanitizeExternalString(String(m.id || ""), 50)}`;
          if (seen.has(id)) continue;
          seen.add(id);

          // outcomePrices is a JSON string like '["0.53", "0.47"]'
          let prob = 50;
          try {
            const prices = typeof m.outcomePrices === "string" ? JSON.parse(m.outcomePrices) : m.outcomePrices;
            if (Array.isArray(prices) && prices.length > 0) {
              prob = parseFloat(prices[0]) * 100;
            }
          } catch { /* fallback 50 */ }

          const rawVol = parseFloat(m.volume || m.volumeNum || "0");

          allMarkets.push({
            id,
            question,
            probability: Math.max(0, Math.min(100, Math.round(prob))),
            volume: Number.isFinite(rawVol) ? Math.round(rawVol) : 0,
            lastUpdate: sanitizeExternalString(String(m.updatedAt || ""), 30),
            category: categorizeMarket(question),
            source: "polymarket",
            url: `https://polymarket.com/event/${sanitizeExternalString(String(m.slug || m.id || ""), 100)}`,
          });
        }
      }
    } catch {
      // Polymarket optional
    }

    allMarkets.sort((a, b) => b.volume - a.volume);

    return NextResponse.json({
      markets: allMarkets.slice(0, 20),
      count: allMarkets.length,
      sources: ["Manifold Markets", "Polymarket"],
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Prediction markets error:", error instanceof Error ? error.message : "Unknown");
    return NextResponse.json({ markets: [], error: "Prediction markets unavailable" });
  }
}
