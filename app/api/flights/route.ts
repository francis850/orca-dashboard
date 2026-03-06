import { NextResponse } from "next/server";
import { safeFetch, safeNumber, sanitizeExternalString, checkRateLimit } from "../../lib/security";

type FlightCategory = "military" | "airline" | "private" | "unknown";

interface FlightData {
  icao24: string;
  callsign: string;
  origin_country: string;
  latitude: number;
  longitude: number;
  altitude: number;
  velocity: number;
  heading: number;
  on_ground: boolean;
  squawk: string;
  category: FlightCategory;
  airline: string; // resolved airline name or empty
}

// Known military callsign prefixes
const MIL_PREFIXES = [
  "RCH", "REACH", "EVAC", "DUKE", "COBRA", "VIPER",
  "BONE", "DOOM", "FURY", "BOLT", "WRATH", "RAID",
  "FORTE", "JAKE", "GOTHAM", "TOPCAT", "LAGR", "SHADY",
  "NCHO", "IRON", "HAWK", "TREND", "CASA",
  "NATO", "RRR", "MMF", "CNV", "GAF", "RFR",
  "IAF", "TUAF", "TKF",
  "RSD", "RSF", "PAF",
];

// Callsign prefix → airline name mapping
const AIRLINE_MAP: Record<string, string> = {
  "THY": "Turkish Airlines", "TK": "Turkish Airlines",
  "DLH": "Lufthansa", "LH": "Lufthansa",
  "UAE": "Emirates", "EK": "Emirates",
  "QTR": "Qatar Airways", "QR": "Qatar Airways",
  "ETH": "Ethiopian Airlines", "ET": "Ethiopian",
  "SIA": "Singapore Airlines", "SQ": "Singapore",
  "KLM": "KLM", "BAW": "British Airways", "BA": "British Airways",
  "AFR": "Air France", "AF": "Air France",
  "DAL": "Delta", "UAL": "United", "AAL": "American",
  "SWR": "Swiss", "AZA": "ITA Airways",
  "ELY": "El Al", "LY": "El Al",
  "IRA": "Iran Air", "IR": "Iran Air",
  "IRC": "Iran Aseman", "MSR": "EgyptAir",
  "MEA": "Middle East Airlines", "SVA": "Saudia",
  "GFA": "Gulf Air", "KAC": "Kuwait Airways",
  "OMA": "Oman Air", "FDB": "flydubai",
  "ETD": "Etihad", "AIC": "Air India",
  "PIA": "PIA", "FIN": "Finnair",
  "SAS": "SAS", "LOT": "LOT Polish",
  "AEE": "Aegean", "PGT": "Pegasus",
  "AHY": "Azerbaijan Airlines", "KZR": "Air Astana",
  "UZB": "Uzbekistan Airways", "TUA": "Turkmenistan",
  "CAI": "Corendon", "SXS": "SunExpress",
  "ANA": "ANA", "JAL": "Japan Airlines",
  "KAL": "Korean Air", "AAR": "Asiana",
  "CPA": "Cathay Pacific", "CSN": "China Southern",
  "CCA": "Air China", "CES": "China Eastern",
  "TAI": "TACA",
  "RJA": "Royal Jordanian", "FLY": "FlyArystan",
  "WZZ": "Wizz Air", "RYR": "Ryanair",
  "EZY": "easyJet", "VOI": "Volaris",
  "ANE": "Air Nostrum", "IBE": "Iberia",
  "TAP": "TAP Portugal", "AUA": "Austrian",
  "BEL": "Brussels Airlines", "SWA": "Southwest",
  "JBU": "JetBlue", "NKS": "Spirit",
  "ASA": "Alaska Airlines",
  "MAS": "Malaysia Airlines", "THA": "Thai Airways",
  "GIA": "Garuda", "VIR": "Virgin Atlantic",
  "RAM": "Royal Air Maroc", "TUN": "Tunisair",
  "AZG": "AZAL Cargo", "CLX": "Cargolux",
  "FDX": "FedEx", "UPS": "UPS", "GTI": "Atlas Air",
  "MPH": "Martinair", "ABW": "AirBridge Cargo",
};

function classifyFlight(callsign: string, _origin: string): { category: FlightCategory; airline: string } {
  const upper = callsign.toUpperCase();

  // Military
  if (MIL_PREFIXES.some((p) => upper.startsWith(p))) {
    return { category: "military", airline: "" };
  }

  // Airline — match longest prefix first
  for (const [prefix, name] of Object.entries(AIRLINE_MAP)) {
    if (upper.startsWith(prefix)) {
      return { category: "airline", airline: name };
    }
  }

  // No callsign = unknown (possibly military with transponder off)
  if (!callsign) {
    return { category: "unknown", airline: "" };
  }

  // Has a callsign but not in our airline map — likely private/charter/cargo
  // Callsigns that are mostly digits after 1-2 letters are often private
  const stripped = upper.replace(/[0-9]/g, "");
  if (stripped.length <= 2) {
    return { category: "private", airline: "" };
  }

  return { category: "private", airline: "" };
}

export async function GET() {
  const rl = checkRateLimit("flights", 15, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ flights: [], error: "Rate limited" }, { status: 429 });
  }

  try {
    const url = "https://opensky-network.org/api/states/all?lamin=20&lomin=30&lamax=42&lomax=66";
    const res = await safeFetch(url, {
      next: { revalidate: 30 },
      headers: { "User-Agent": "OSINT-Dashboard/1.0" },
    }, { timeoutMs: 15000, maxBytes: 10 * 1024 * 1024 });

    if (!res.ok) {
      return NextResponse.json({ flights: [], error: "OpenSky unavailable" });
    }

    const data = await res.json();
    const states: unknown[][] = data?.states || [];

    const allFlights: FlightData[] = states.slice(0, 500).map((s) => {
      const callsign = sanitizeExternalString(String(s[1] || "").trim(), 10);
      const origin = sanitizeExternalString(String(s[2] || ""), 30);
      const { category, airline } = classifyFlight(callsign, origin);

      // Override category for emergency squawks
      const squawk = sanitizeExternalString(String(s[14] || ""), 6);
      const finalCategory = ["7700", "7600", "7500"].includes(squawk) ? "military" as FlightCategory : category;

      return {
        icao24: sanitizeExternalString(String(s[0] || ""), 10),
        callsign,
        origin_country: origin,
        latitude: safeNumber(s[6], -90, 90, 0),
        longitude: safeNumber(s[5], -180, 180, 0),
        altitude: safeNumber(s[7], 0, 50000, 0),
        velocity: safeNumber(s[9], 0, 3000, 0),
        heading: safeNumber(s[10], 0, 360, 0),
        on_ground: Boolean(s[8]),
        squawk,
        category: finalCategory,
        airline,
      };
    }).filter((f) => f.latitude !== 0 && f.longitude !== 0);

    // Counts by category
    const counts = { airline: 0, military: 0, private: 0, unknown: 0 };
    for (const f of allFlights) counts[f.category]++;

    // Top airlines by frequency
    const airlineCounts: Record<string, number> = {};
    for (const f of allFlights) {
      if (f.airline) airlineCounts[f.airline] = (airlineCounts[f.airline] || 0) + 1;
    }
    const topAirlines = Object.entries(airlineCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([name, count]) => ({ name, count }));

    // Country breakdown
    const byCountry: Record<string, number> = {};
    for (const f of allFlights) byCountry[f.origin_country] = (byCountry[f.origin_country] || 0) + 1;
    const topCountries = Object.entries(byCountry)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([country, count]) => ({ country, count }));

    // Altitude breakdown
    const highAlt = allFlights.filter((f) => f.altitude > 10000).length;
    const midAlt = allFlights.filter((f) => f.altitude > 3000 && f.altitude <= 10000).length;
    const lowAlt = allFlights.filter((f) => f.altitude > 0 && f.altitude <= 3000).length;
    const ground = allFlights.filter((f) => f.on_ground || f.altitude === 0).length;

    return NextResponse.json({
      flights: allFlights,
      totalCount: allFlights.length,
      counts,
      topAirlines,
      topCountries,
      altitudeBreakdown: { highAlt, midAlt, lowAlt, ground },
      source: "OpenSky Network",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Flights error:", error instanceof Error ? error.message : "Unknown");
    return NextResponse.json({ flights: [], error: "Flight data unavailable" });
  }
}
