import { NextResponse } from "next/server";
import { safeFetch, checkRateLimit } from "../../lib/security";

// Known commercial routes that normally overfly Iran/Iraq
// If these routes start detouring, airspace is about to close
interface RouteCheck {
  name: string;
  origin: string;
  dest: string;
  normalPath: string; // description
  checkBox: { lamin: number; lamax: number; lomin: number; lomax: number }; // box that flights normally pass through
}

const ROUTES: RouteCheck[] = [
  { name: "Dubai-London", origin: "DXB", dest: "LHR", normalPath: "Over Iraq/Turkey", checkBox: { lamin: 30, lamax: 38, lomin: 42, lomax: 50 } },
  { name: "Doha-Frankfurt", origin: "DOH", dest: "FRA", normalPath: "Over Iraq/Turkey", checkBox: { lamin: 32, lamax: 40, lomin: 40, lomax: 48 } },
  { name: "Istanbul-Dubai", origin: "IST", dest: "DXB", normalPath: "Over Iraq/Iran", checkBox: { lamin: 28, lamax: 38, lomin: 42, lomax: 55 } },
  { name: "Mumbai-London", origin: "BOM", dest: "LHR", normalPath: "Over Iran/Turkey", checkBox: { lamin: 28, lamax: 40, lomin: 48, lomax: 60 } },
];

// Iran/Iraq airspace bounding box
const CONFLICT_ZONE = { lamin: 25, lamax: 40, lomin: 40, lomax: 63 };

export async function GET() {
  const rl = checkRateLimit("flight-deviations", 10, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limited" }, { status: 429 });
  }

  try {
    // Fetch all flights in the broader Middle East region
    const url = `https://opensky-network.org/api/states/all?lamin=${CONFLICT_ZONE.lamin}&lamax=${CONFLICT_ZONE.lamax}&lomin=${CONFLICT_ZONE.lomin}&lomax=${CONFLICT_ZONE.lomax}`;
    const res = await safeFetch(url, {
      next: { revalidate: 120 },
      headers: { "User-Agent": "OSINT-Dashboard/1.0" },
    }, { timeoutMs: 15000, maxBytes: 5 * 1024 * 1024 });

    let flightsInZone = 0;
    let commercialInZone = 0;
    let militaryInZone = 0;
    const callsigns: string[] = [];

    if (res.ok) {
      const data = await res.json();
      const states = data?.states || [];
      flightsInZone = states.length;

      for (const s of states) {
        const callsign = String(s[1] || "").trim();
        const origin = String(s[2] || "");
        const altitude = s[7] || 0; // meters

        // Commercial flights are typically above 9000m (FL300+)
        if (altitude > 9000) {
          commercialInZone++;
          if (callsign) callsigns.push(callsign);
        }

        // Military indicators
        if (/^RCH|^DUKE|^REACH|^MC|^CNV|^RRR|^IAF|^THY9/i.test(callsign) || origin === "") {
          militaryInZone++;
        }
      }
    }

    // Also fetch flights AROUND the zone (detour detection)
    // Southern detour route (over Saudi/Egypt)
    const detourUrl = `https://opensky-network.org/api/states/all?lamin=20&lamax=30&lomin=30&lomax=55`;
    let detourCount = 0;
    try {
      const detourRes = await safeFetch(detourUrl, {
        next: { revalidate: 120 },
        headers: { "User-Agent": "OSINT-Dashboard/1.0" },
      }, { timeoutMs: 15000, maxBytes: 5 * 1024 * 1024 });
      if (detourRes.ok) {
        const detourData = await detourRes.json();
        const detourStates = detourData?.states || [];
        // Count high-altitude flights (commercial) on the detour route
        for (const s of detourStates) {
          const altitude = s[7] || 0;
          if (altitude > 9000) detourCount++;
        }
      }
    } catch { /* detour check optional */ }

    // Compute deviation score
    // Normal: ~60-100 commercial flights over Iran/Iraq at any time
    // During conflict: near zero, with detour count spiking
    const normalBaseline = 80;
    const deviationScore = commercialInZone < 10 ? 100
      : commercialInZone < 30 ? 75
      : commercialInZone < normalBaseline * 0.5 ? 50
      : commercialInZone < normalBaseline * 0.8 ? 25
      : 0;

    const status = deviationScore >= 75 ? "AIRSPACE AVOIDED"
      : deviationScore >= 50 ? "SIGNIFICANT REROUTING"
      : deviationScore >= 25 ? "PARTIAL DEVIATION"
      : "NORMAL ROUTING";

    const signals: string[] = [];
    if (commercialInZone < 20) signals.push("Near-total commercial avoidance of Iran/Iraq airspace");
    if (detourCount > 100) signals.push(`${detourCount} high-altitude flights on southern detour (Saudi/Egypt route)`);
    if (militaryInZone > 15) signals.push(`${militaryInZone} military aircraft detected in conflict zone`);
    if (deviationScore > 50 && detourCount > commercialInZone * 2) signals.push("Detour traffic exceeds direct routing — mass rerouting confirmed");

    return NextResponse.json({
      conflictZone: {
        totalFlights: flightsInZone,
        commercial: commercialInZone,
        military: militaryInZone,
      },
      detour: {
        southernRoute: detourCount,
      },
      deviationScore,
      status,
      signals,
      routes: ROUTES.map((r) => r.name),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Flight deviations error:", error instanceof Error ? error.message : "Unknown");
    return NextResponse.json({
      conflictZone: { totalFlights: 0, commercial: 0, military: 0 },
      detour: { southernRoute: 0 },
      deviationScore: 0,
      status: "UNKNOWN",
      signals: [],
      error: "API error",
    });
  }
}
