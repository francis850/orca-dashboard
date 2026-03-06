import { NextResponse } from "next/server";
import { safeFetch, safeReadText, safeNumber, sanitizeExternalString, checkRateLimit } from "../../lib/security";

const MAP_KEY = process.env.FIRMS_MAP_KEY || "";

interface FirmsDataPoint {
  latitude: number;
  longitude: number;
  brightness: number;
  acq_date: string;
  acq_time: string;
  confidence: string;
  satellite: string;
  frp: number;
}

export async function GET() {
  // Rate limit: 30 requests per minute per endpoint
  const rl = checkRateLimit("firms", 30, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ data: [], error: "Rate limited" }, { status: 429 });
  }

  try {
    const west = 25, south = 20, east = 66, north = 45;
    const key = MAP_KEY;
    if (!key) {
      return NextResponse.json({ data: [], error: "FIRMS_MAP_KEY not configured", cached: false });
    }
    const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${key}/VIIRS_SNPP_NRT/${west},${south},${east},${north}/2`;

    const res = await safeFetch(url, {
      next: { revalidate: 900 },
      headers: { "User-Agent": "OSINT-Dashboard/1.0" },
    }, { timeoutMs: 15000, maxBytes: 10 * 1024 * 1024 }); // FIRMS can return large CSVs

    if (!res.ok) {
      return NextResponse.json({ data: [], error: "FIRMS API unavailable", cached: false });
    }

    const csv = await safeReadText(res, 10 * 1024 * 1024);
    const lines = csv.trim().split("\n");
    if (lines.length < 2) {
      return NextResponse.json({ data: [], cached: false });
    }

    const headers = lines[0].split(",");
    const latIdx = headers.indexOf("latitude");
    const lngIdx = headers.indexOf("longitude");
    const brightIdx = headers.indexOf("bright_ti4") !== -1 ? headers.indexOf("bright_ti4") : headers.indexOf("brightness");
    const dateIdx = headers.indexOf("acq_date");
    const timeIdx = headers.indexOf("acq_time");
    const confIdx = headers.indexOf("confidence");
    const satIdx = headers.indexOf("satellite");
    const frpIdx = headers.indexOf("frp");

    // Cap at 5000 data points to prevent client-side overload
    const maxPoints = 5000;
    const data: FirmsDataPoint[] = lines.slice(1, maxPoints + 1).map((line) => {
      const cols = line.split(",");
      return {
        latitude: safeNumber(cols[latIdx], -90, 90, 0),
        longitude: safeNumber(cols[lngIdx], -180, 180, 0),
        brightness: safeNumber(cols[brightIdx], 0, 1000, 0),
        acq_date: sanitizeExternalString(cols[dateIdx], 20),
        acq_time: sanitizeExternalString(cols[timeIdx], 10),
        confidence: sanitizeExternalString(cols[confIdx], 20),
        satellite: sanitizeExternalString(cols[satIdx], 30),
        frp: safeNumber(cols[frpIdx], 0, 100000, 0),
      };
    }).filter((d) => d.latitude !== 0 || d.longitude !== 0);

    return NextResponse.json({
      data,
      count: data.length,
      source: "NASA FIRMS VIIRS_SNPP_NRT",
      region: "Iran + border (44-63E, 25-40N)",
      cached: false,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("FIRMS fetch error:", message);
    return NextResponse.json({ data: [], error: "Failed to fetch FIRMS data", cached: false });
  }
}
