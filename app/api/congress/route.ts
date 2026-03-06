import { NextResponse } from "next/server";
import { safeFetch, sanitizeExternalString, checkRateLimit } from "../../lib/security";

interface CongressItem {
  title: string;
  type: string;
  url: string;
  date: string;
  chamber: string;
  relevance: "war_powers" | "sanctions" | "defense_spending" | "ceasefire" | "authorization" | "general";
}

function classifyRelevance(title: string): CongressItem["relevance"] {
  const lower = title.toLowerCase();
  if (/war powers|aumf|authorization.*military|use of force/i.test(lower)) return "war_powers";
  if (/sanction|embargo|asset.?freeze/i.test(lower)) return "sanctions";
  if (/defense.*spend|military.*budget|pentagon.*fund|appropriat.*defense/i.test(lower)) return "defense_spending";
  if (/ceasefire|peace|negotiat|diplomac|de.?escalat/i.test(lower)) return "ceasefire";
  if (/authoriz|resolution.*iran|resolution.*military/i.test(lower)) return "authorization";
  return "general";
}

export async function GET() {
  const rl = checkRateLimit("congress", 10, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ items: [], error: "Rate limited" }, { status: 429 });
  }

  try {
    // Congress.gov API - search for Iran-related bills and resolutions
    const queries = [
      "iran+war",
      "iran+military",
      "iran+sanctions",
      "war+powers+authorization",
      "defense+spending+iran",
      "ceasefire+iran",
    ];

    const allItems: CongressItem[] = [];
    const seen = new Set<string>();

    for (const q of queries) {
      try {
        // Use Congress.gov search RSS feed (no API key needed)
        const url = `https://www.congress.gov/search?q=%7B%22source%22%3A%22legislation%22%2C%22search%22%3A%22${q}%22%7D&searchResultViewType=expanded`;
        // Actually use the API endpoint
        const apiUrl = `https://api.congress.gov/v3/bill?query=${encodeURIComponent(q)}&limit=10&sort=updateDate+desc&format=json&api_key=DEMO_KEY`;

        const res = await safeFetch(apiUrl, {
          next: { revalidate: 3600 },
          headers: { "User-Agent": "OSINT-Dashboard/1.0" },
        }, { timeoutMs: 10000, maxBytes: 1024 * 1024 });

        if (!res.ok) continue;
        const data = await res.json();
        const bills = data?.bills || [];

        for (const b of bills) {
          const title = sanitizeExternalString(String(b.title || ""), 300);
          const dedupeKey = title.toLowerCase().slice(0, 60);
          if (seen.has(dedupeKey) || !title) continue;
          seen.add(dedupeKey);

          // Filter for Iran/conflict relevance
          const lower = title.toLowerCase();
          const relevant = ["iran", "persian", "hormuz", "irgc", "war power", "aumf", "military force", "defense appropriat"].some((k) => lower.includes(k));
          if (!relevant) continue;

          allItems.push({
            title,
            type: sanitizeExternalString(String(b.type || ""), 20),
            url: sanitizeExternalString(String(b.url || b.congressGovUrl || ""), 500),
            date: sanitizeExternalString(String(b.updateDate || b.latestAction?.actionDate || ""), 20),
            chamber: sanitizeExternalString(String(b.originChamber || ""), 10),
            relevance: classifyRelevance(title),
          });
        }
      } catch {
        continue;
      }
    }

    // Sort by date descending
    allItems.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    // Count by type
    const counts: Record<string, number> = {};
    for (const item of allItems) {
      counts[item.relevance] = (counts[item.relevance] || 0) + 1;
    }

    return NextResponse.json({
      items: allItems.slice(0, 20),
      counts,
      total: allItems.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Congress error:", error instanceof Error ? error.message : "Unknown");
    return NextResponse.json({ items: [], counts: {}, error: "API error" });
  }
}
