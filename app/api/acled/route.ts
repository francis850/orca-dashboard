import { NextResponse } from "next/server";
import { safeFetch, sanitizeExternalString, safeNumber, checkRateLimit } from "../../lib/security";

interface AcledEvent {
  event_id: string;
  event_date: string;
  event_type: string;
  sub_event_type: string;
  actor1: string;
  actor2: string;
  country: string;
  admin1: string;
  location: string;
  latitude: number;
  longitude: number;
  fatalities: number;
  source: string;
  notes: string;
}

// ACLED public read-only endpoint — no auth needed for limited queries
// Focus on Iran, Iraq, Syria, Turkey, Israel region
const COUNTRIES = ["Iran", "Iraq", "Syria", "Turkey", "Israel", "Lebanon", "Yemen"];

export async function GET() {
  const rl = checkRateLimit("acled", 10, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ events: [], error: "Rate limited" }, { status: 429 });
  }

  try {
    const key = process.env.ACLED_API_KEY || "";
    const email = process.env.ACLED_EMAIL || "";

    // ACLED read API — public with optional key for higher limits
    const countryFilter = COUNTRIES.join("|");
    let url = `https://api.acleddata.com/acled/read?event_date=${getDateRange()}&event_date_where=BETWEEN&country=${encodeURIComponent(countryFilter)}&limit=100`;

    if (key && email) {
      url += `&key=${encodeURIComponent(key)}&email=${encodeURIComponent(email)}`;
    }

    const res = await safeFetch(url, {
      next: { revalidate: 3600 },
      headers: { "User-Agent": "OSINT-Dashboard/1.0" },
    }, { timeoutMs: 15000, maxBytes: 5 * 1024 * 1024 });

    if (!res.ok) {
      return NextResponse.json({ events: [], error: "ACLED API unavailable" });
    }

    const json = await res.json();
    const rawEvents = json?.data || [];

    const events: AcledEvent[] = rawEvents.slice(0, 100).map((e: Record<string, unknown>) => ({
      event_id: sanitizeExternalString(String(e.event_id_cnty || e.data_id || ""), 30),
      event_date: sanitizeExternalString(String(e.event_date || ""), 20),
      event_type: sanitizeExternalString(String(e.event_type || ""), 50),
      sub_event_type: sanitizeExternalString(String(e.sub_event_type || ""), 50),
      actor1: sanitizeExternalString(String(e.actor1 || ""), 100),
      actor2: sanitizeExternalString(String(e.actor2 || ""), 100),
      country: sanitizeExternalString(String(e.country || ""), 30),
      admin1: sanitizeExternalString(String(e.admin1 || ""), 50),
      location: sanitizeExternalString(String(e.location || ""), 100),
      latitude: safeNumber(e.latitude, -90, 90, 0),
      longitude: safeNumber(e.longitude, -180, 180, 0),
      fatalities: safeNumber(e.fatalities, 0, 100000, 0),
      source: sanitizeExternalString(String(e.source || ""), 200),
      notes: sanitizeExternalString(String(e.notes || ""), 500),
    }));

    return NextResponse.json({
      events,
      count: events.length,
      countries: COUNTRIES,
      source: "ACLED (Armed Conflict Location & Event Data)",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("ACLED error:", error instanceof Error ? error.message : "Unknown");
    return NextResponse.json({ events: [], error: "ACLED API error" });
  }
}

function getDateRange(): string {
  const end = new Date();
  const start = new Date();
  start.setDate(start.getDate() - 30);
  return `${formatDate(start)}|${formatDate(end)}`;
}

function formatDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
