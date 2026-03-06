import { NextResponse } from "next/server";
import { safeFetch, sanitizeExternalString, checkRateLimit } from "../../lib/security";

interface SarPass {
  name: string;
  date: string;
  site: string;
  siteCoords: { lat: number; lng: number };
  sizeMB: number;
  type: string; // GRD or SLC
  daysAgo: number;
}

// Key military/strategic sites to monitor SAR revisit frequency
const SITES = [
  { name: "Natanz (Nuclear)", lat: 33.72, lng: 51.73 },
  { name: "Fordow (Nuclear)", lat: 34.88, lng: 51.58 },
  { name: "Isfahan (Nuclear)", lat: 32.65, lng: 51.68 },
  { name: "Parchin (Military)", lat: 35.52, lng: 51.77 },
  { name: "Bandar Abbas (Naval)", lat: 27.18, lng: 56.28 },
  { name: "Bushehr (Nuclear)", lat: 28.83, lng: 50.89 },
  { name: "Chabahar (Port)", lat: 25.29, lng: 60.64 },
  { name: "Tabriz (Air Base)", lat: 38.13, lng: 46.24 },
];

export async function GET() {
  const rl = checkRateLimit("satellite", 5, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ passes: [], error: "Rate limited" }, { status: 429 });
  }

  try {
    const allPasses: SarPass[] = [];
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
    const startDate = weekAgo.toISOString().replace(/\.\d+Z/, ".000Z");

    // Query Copernicus Data Space for recent Sentinel-1 SAR passes over each site
    for (const site of SITES) {
      try {
        const filter = [
          "Collection/Name eq 'SENTINEL-1'",
          `ContentDate/Start gt ${startDate}`,
          `OData.CSC.Intersects(area=geography'SRID=4326;POINT(${site.lng} ${site.lat})')`,
        ].join(" and ");

        const url = `https://catalogue.dataspace.copernicus.eu/odata/v1/Products?$filter=${encodeURIComponent(filter)}&$top=5&$orderby=ContentDate/Start desc`;
        const res = await safeFetch(url, {
          next: { revalidate: 3600 },
          headers: { "User-Agent": "OSINT-Dashboard/1.0" },
        }, { timeoutMs: 15000, maxBytes: 1024 * 1024 });

        if (res.ok) {
          const data = await res.json();
          const products = data?.value || [];

          for (const p of products) {
            const name = sanitizeExternalString(String(p.Name || ""), 100);
            const dateStr = String(p.ContentDate?.Start || "");
            const sizeMB = Math.round((Number(p.ContentLength) || 0) / 1024 / 1024);
            const passDate = new Date(dateStr);
            const daysAgo = Math.round((now.getTime() - passDate.getTime()) / (1000 * 60 * 60 * 24));

            // Determine type from filename
            const type = name.includes("_GRD") ? "GRD" : name.includes("_SLC") ? "SLC" : "Other";

            // Skip duplicates (COG vs regular)
            if (type === "GRD" && name.includes("_COG")) continue;

            allPasses.push({
              name,
              date: dateStr,
              site: site.name,
              siteCoords: { lat: site.lat, lng: site.lng },
              sizeMB,
              type,
              daysAgo,
            });
          }
        }
      } catch {
        // Skip failed site query
      }
    }

    // Sort by date descending
    allPasses.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    // Compute revisit stats per site
    const siteStats = SITES.map((site) => {
      const passes = allPasses.filter((p) => p.site === site.name);
      const lastPass = passes[0];

      // Deduplicate by calendar date to compute true revisit interval
      const uniqueDates = [...new Set(passes.map((p) => new Date(p.date).toISOString().slice(0, 10)))].sort().reverse();
      const avgInterval = uniqueDates.length > 1
        ? Math.round(
            uniqueDates.slice(0, -1).reduce((sum, d, i) => {
              const next = uniqueDates[i + 1];
              return sum + (new Date(d).getTime() - new Date(next).getTime()) / (1000 * 60 * 60 * 24);
            }, 0) / (uniqueDates.length - 1)
          )
        : null;

      return {
        site: site.name,
        coords: { lat: site.lat, lng: site.lng },
        passCount: passes.length,
        uniqueDays: uniqueDates.length,
        lastPassDate: lastPass?.date || null,
        lastPassDaysAgo: lastPass?.daysAgo ?? null,
        avgRevisitDays: avgInterval,
      };
    });

    return NextResponse.json({
      passes: allPasses.slice(0, 40),
      siteStats,
      totalPasses: allPasses.length,
      sites: SITES.map((s) => s.name),
      source: "Copernicus Data Space (Sentinel-1 SAR)",
      period: "14 days",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Satellite error:", error instanceof Error ? error.message : "Unknown");
    return NextResponse.json({ passes: [], siteStats: [], error: "Satellite API error" });
  }
}
