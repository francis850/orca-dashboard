import { NextResponse } from "next/server";
import { checkRateLimit } from "../../lib/security";

// In-memory snapshot store (resets on cold start)
// For persistent storage, swap with Vercel KV or Supabase
interface Snapshot {
  timestamp: string;
  tensions: Record<string, number>;
  flightCount: number;
  milFlightCount: number;
  firmsCount: number;
  newsCount: number;
  orefActive: boolean;
  threatLevel: string;
  anomalyCount: number;
}

const MAX_SNAPSHOTS = 288; // 24 hours at 5-minute intervals
const snapshots: Snapshot[] = [];

export async function GET(request: Request) {
  const rl = checkRateLimit("snapshot", 20, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limited" }, { status: 429 });
  }

  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action") || "list";

  if (action === "record") {
    return await recordSnapshot(request);
  }

  // Return snapshot history
  return NextResponse.json({
    snapshots,
    count: snapshots.length,
    maxSnapshots: MAX_SNAPSHOTS,
    oldestTimestamp: snapshots[0]?.timestamp || null,
    newestTimestamp: snapshots[snapshots.length - 1]?.timestamp || null,
  });
}

async function recordSnapshot(request: Request) {
  const host = new URL(request.url).searchParams.get("host") || request.headers.get("host") || "localhost:3000";
  const protocol = host.includes("localhost") ? "http" : "https";
  const baseUrl = `${protocol}://${host}`;

  try {
    const [gdeltRes, flightsRes, firmsRes, orefRes, analysisRes] = await Promise.all([
      fetch(`${baseUrl}/api/gdelt`).then((r) => r.json()).catch(() => ({ tensions: [] })),
      fetch(`${baseUrl}/api/flights`).then((r) => r.json()).catch(() => ({ totalCount: 0, counts: {} })),
      fetch(`${baseUrl}/api/firms`).then((r) => r.json()).catch(() => ({ data: [] })),
      fetch(`${baseUrl}/api/oref`).then((r) => r.json()).catch(() => ({ active: false })),
      fetch(`${baseUrl}/api/analysis`).then((r) => r.json()).catch(() => ({ overallThreat: "unknown", anomalyCount: 0 })),
    ]);

    const tensions: Record<string, number> = {};
    for (const t of (gdeltRes.tensions || [])) {
      tensions[t.pair] = t.score;
    }

    const snapshot: Snapshot = {
      timestamp: new Date().toISOString(),
      tensions,
      flightCount: flightsRes.totalCount || 0,
      milFlightCount: (flightsRes.counts?.military || 0) + (flightsRes.counts?.unknown || 0),
      firmsCount: (firmsRes.data || []).length,
      newsCount: 0,
      orefActive: orefRes.active || false,
      threatLevel: analysisRes.overallThreat || "unknown",
      anomalyCount: analysisRes.anomalyCount || 0,
    };

    snapshots.push(snapshot);
    if (snapshots.length > MAX_SNAPSHOTS) snapshots.shift();

    return NextResponse.json({ recorded: true, snapshot, totalSnapshots: snapshots.length });
  } catch (error) {
    return NextResponse.json({ error: "Snapshot recording failed" });
  }
}
