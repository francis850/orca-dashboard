import { NextResponse } from "next/server";
import { checkRateLimit } from "../../lib/security";

// April 2024 Iran-Israel exchange baseline data
const APRIL_2024 = {
  preAttack: { tensionAvg: 72, firmsBaseline: 15, flightAnomalies: 8, gdeltTone: -4.2 },
  duringAttack: { tensionPeak: 95, firmsPeak: 180, flightPeak: 45, gdeltTone: -8.7, casualties: 0, duration: "5 hours" },
  postAttack: { tensionAvg: 65, firmsBaseline: 25, normalizationDays: 4 },
};

function similarity(current: number, baseline: number, max: number): number {
  if (max === 0) return 0;
  return Math.min(100, Math.round((current / max) * 100));
}

export async function GET(request: Request) {
  const rl = checkRateLimit("historical", 20, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limited" }, { status: 429 });
  }

  const host = new URL(request.url).searchParams.get("host") || request.headers.get("host") || "localhost:3000";
  const protocol = host.includes("localhost") ? "http" : "https";
  const baseUrl = `${protocol}://${host}`;

  try {
    const [gdeltRes, firmsRes, flightsRes, analysisRes] = await Promise.all([
      fetch(`${baseUrl}/api/gdelt`).then((r) => r.json()).catch(() => ({ tensions: [] })),
      fetch(`${baseUrl}/api/firms`).then((r) => r.json()).catch(() => ({ data: [] })),
      fetch(`${baseUrl}/api/flights`).then((r) => r.json()).catch(() => ({ totalCount: 0, counts: {} })),
      fetch(`${baseUrl}/api/analysis`).then((r) => r.json()).catch(() => ({ overallThreat: "unknown" })),
    ]);

    const tensions = gdeltRes.tensions || [];
    const avgTension = tensions.length > 0 ? tensions.reduce((s: number, t: { score: number }) => s + t.score, 0) / tensions.length : 0;
    const firmsCount = (firmsRes.data || []).length;
    const milFlights = (flightsRes.counts?.military || 0) + (flightsRes.counts?.unknown || 0);

    const current = {
      tension: Math.round(avgTension),
      thermalHotspots: firmsCount,
      militaryFlights: milFlights,
      threatLevel: analysisRes.overallThreat || "unknown",
    };

    const sim = {
      tension: similarity(current.tension, APRIL_2024.duringAttack.tensionPeak, APRIL_2024.duringAttack.tensionPeak),
      thermal: similarity(current.thermalHotspots, APRIL_2024.duringAttack.firmsPeak, APRIL_2024.duringAttack.firmsPeak),
      flights: similarity(current.militaryFlights, APRIL_2024.duringAttack.flightPeak, APRIL_2024.duringAttack.flightPeak),
      overall: 0,
    };
    sim.overall = Math.round((sim.tension + sim.thermal + sim.flights) / 3);

    let phase: string;
    if (sim.overall > 75) phase = "active-conflict";
    else if (sim.overall > 50) phase = "pre-escalation";
    else if (sim.overall > 30) phase = "elevated-baseline";
    else phase = "below-baseline";

    // Check if we're exceeding April 2024
    if (current.thermalHotspots > APRIL_2024.duringAttack.firmsPeak || current.tension > APRIL_2024.duringAttack.tensionPeak) {
      phase = "exceeds-baseline";
    }

    return NextResponse.json({
      current,
      baseline: APRIL_2024,
      similarity: sim,
      phase,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Historical error:", error instanceof Error ? error.message : "Unknown");
    return NextResponse.json({
      current: {},
      baseline: APRIL_2024,
      similarity: { tension: 0, thermal: 0, flights: 0, overall: 0 },
      phase: "unknown",
      error: "Evaluation failed",
    });
  }
}
