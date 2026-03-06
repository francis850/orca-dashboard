import { NextResponse } from "next/server";
import { checkRateLimit } from "../../lib/security";
import {
  correlateEvents,
  detectFlightAnomalies,
  detectFirmsAnomalies,
  detectTensionAnomalies,
  type Anomaly,
} from "../../lib/correlator";

// Known military/nuclear sites for FIRMS proximity detection
const KEY_SITES = [
  { name: "Natanz", lat: 33.72, lng: 51.73 },
  { name: "Fordow", lat: 34.88, lng: 51.58 },
  { name: "Isfahan", lat: 32.65, lng: 51.68 },
  { name: "Parchin", lat: 35.52, lng: 51.77 },
  { name: "Bandar Abbas", lat: 27.18, lng: 56.28 },
  { name: "Bushehr", lat: 28.83, lng: 50.89 },
  { name: "Tabriz Air Base", lat: 38.13, lng: 46.24 },
  { name: "Kharg Island", lat: 29.24, lng: 50.32 },
];

// In-memory baseline tracking (resets per cold start, improves over time)
let flightBaseline: { samples: number[]; milSamples: number[] } = { samples: [], milSamples: [] };

export async function GET(request: Request) {
  const rl = checkRateLimit("analysis", 10, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limited" }, { status: 429 });
  }

  const { searchParams } = new URL(request.url);
  const host = searchParams.get("host") || request.headers.get("host") || "localhost:3000";
  const protocol = host.includes("localhost") ? "http" : "https";
  const baseUrl = `${protocol}://${host}`;

  try {
    // Fetch all data sources in parallel
    const [firmsRes, gdeltRes, flightsRes, orefRes] = await Promise.all([
      fetch(`${baseUrl}/api/firms`).then((r) => r.json()).catch(() => ({ data: [] })),
      fetch(`${baseUrl}/api/gdelt`).then((r) => r.json()).catch(() => ({ tensions: [] })),
      fetch(`${baseUrl}/api/flights`).then((r) => r.json()).catch(() => ({ flights: [], totalCount: 0, counts: { military: 0, unknown: 0 } })),
      fetch(`${baseUrl}/api/oref`).then((r) => r.json()).catch(() => ({ alerts: [], active: false })),
    ]);

    // === ANOMALY DETECTION ===
    const anomalies: Anomaly[] = [];

    // Flight anomalies
    const avgTotal = flightBaseline.samples.length > 0
      ? flightBaseline.samples.reduce((s, v) => s + v, 0) / flightBaseline.samples.length : null;
    const avgMil = flightBaseline.milSamples.length > 0
      ? flightBaseline.milSamples.reduce((s, v) => s + v, 0) / flightBaseline.milSamples.length : null;

    if (avgTotal !== null && avgMil !== null) {
      anomalies.push(...detectFlightAnomalies(
        { totalCount: flightsRes.totalCount || 0, counts: flightsRes.counts || { military: 0, unknown: 0 } },
        { avgTotal, avgMilitary: avgMil },
      ));
    }

    // Update baseline
    if (flightsRes.totalCount > 0) {
      flightBaseline.samples.push(flightsRes.totalCount);
      flightBaseline.milSamples.push((flightsRes.counts?.military || 0) + (flightsRes.counts?.unknown || 0));
      // Keep last 20 samples
      if (flightBaseline.samples.length > 20) flightBaseline.samples.shift();
      if (flightBaseline.milSamples.length > 20) flightBaseline.milSamples.shift();
    }

    // FIRMS anomalies near known sites
    const firmsPoints = (firmsRes.data || []).map((p: Record<string, unknown>) => ({
      latitude: Number(p.latitude) || 0,
      longitude: Number(p.longitude) || 0,
      frp: Number(p.frp) || 0,
    }));
    anomalies.push(...detectFirmsAnomalies(firmsPoints, KEY_SITES));

    // Tension anomalies
    anomalies.push(...detectTensionAnomalies(gdeltRes.tensions || []));

    // OREF active alert
    if (orefRes.active) {
      anomalies.push({
        type: "oref_active",
        severity: "critical",
        title: "OREF rocket alert active",
        detail: `${(orefRes.alerts || []).length} active alerts in Israel`,
        value: (orefRes.alerts || []).length,
        threshold: 0,
        timestamp: new Date().toISOString(),
      });
    }

    // === CROSS-SOURCE CORRELATION ===
    // Build geo-points from all sources
    const geoPoints = [];

    // FIRMS thermal events
    for (const p of firmsPoints) {
      if (p.latitude && p.longitude) {
        geoPoints.push({
          lat: p.latitude,
          lng: p.longitude,
          source: "FIRMS",
          type: "thermal/fire",
          timestamp: new Date().toISOString(),
          confidence: Math.min(1, p.frp / 100),
          detail: `FRP: ${p.frp} MW`,
        });
      }
    }

    // Flights (military/unknown only for correlation)
    for (const f of (flightsRes.flights || [])) {
      if (f.category === "military" || f.category === "unknown") {
        geoPoints.push({
          lat: f.latitude,
          lng: f.longitude,
          source: "OpenSky",
          type: "military/flight",
          timestamp: new Date().toISOString(),
          confidence: f.category === "military" ? 0.8 : 0.4,
          detail: `${f.callsign || f.icao24} (${f.origin_country})`,
        });
      }
    }

    const incidents = correlateEvents(geoPoints);

    // === THREAT ASSESSMENT ===
    const criticalCount = anomalies.filter((a) => a.severity === "critical").length;
    const warningCount = anomalies.filter((a) => a.severity === "warning").length;

    let overallThreat: "normal" | "elevated" | "high" | "critical" = "normal";
    if (criticalCount >= 2 || incidents.some((i) => i.confidence === "confirmed")) overallThreat = "critical";
    else if (criticalCount >= 1 || warningCount >= 3) overallThreat = "high";
    else if (warningCount >= 1 || incidents.length >= 2) overallThreat = "elevated";

    return NextResponse.json({
      overallThreat,
      anomalies: anomalies.sort((a, b) => {
        const sev = { critical: 3, warning: 2, info: 1 };
        return (sev[b.severity] || 0) - (sev[a.severity] || 0);
      }),
      anomalyCount: anomalies.length,
      incidents,
      incidentCount: incidents.length,
      sourcesAnalyzed: ["FIRMS", "GDELT", "OpenSky", "OREF"],
      baselineSamples: flightBaseline.samples.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Analysis error:", error instanceof Error ? error.message : "Unknown");
    return NextResponse.json({ error: "Analysis failed", anomalies: [], incidents: [] });
  }
}
