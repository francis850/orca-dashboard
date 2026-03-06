import { NextResponse } from "next/server";
import { checkRateLimit } from "../../lib/security";

interface Alert {
  id: string;
  rule: string;
  severity: "info" | "warning" | "critical";
  message: string;
  triggeredAt: string;
  data: Record<string, unknown>;
}

export async function GET(request: Request) {
  const rl = checkRateLimit("alerts", 30, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ alerts: [], error: "Rate limited" }, { status: 429 });
  }

  const host = new URL(request.url).searchParams.get("host") || request.headers.get("host") || "localhost:3000";
  const protocol = host.includes("localhost") ? "http" : "https";
  const baseUrl = `${protocol}://${host}`;

  try {
    const [gdeltRes, firmsRes, flightsRes, orefRes, analysisRes, casualtiesRes] = await Promise.all([
      fetch(`${baseUrl}/api/gdelt`).then((r) => r.json()).catch(() => ({ tensions: [] })),
      fetch(`${baseUrl}/api/firms`).then((r) => r.json()).catch(() => ({ data: [] })),
      fetch(`${baseUrl}/api/flights`).then((r) => r.json()).catch(() => ({ totalCount: 0, counts: {} })),
      fetch(`${baseUrl}/api/oref`).then((r) => r.json()).catch(() => ({ active: false })),
      fetch(`${baseUrl}/api/analysis`).then((r) => r.json()).catch(() => ({ overallThreat: "unknown", anomalyCount: 0 })),
      fetch(`${baseUrl}/api/casualties`).then((r) => r.json()).catch(() => ({ totals: {} })),
    ]);

    const alerts: Alert[] = [];
    const now = new Date().toISOString();
    let rulesFired = 0;

    // Rule 1: Tension spike
    const tensions = gdeltRes.tensions || [];
    const highTension = tensions.find((t: { score: number; pair: string }) => t.score > 80);
    if (highTension) {
      rulesFired++;
      alerts.push({
        id: "tension-spike",
        rule: "TENSION SPIKE",
        severity: highTension.score > 90 ? "critical" : "warning",
        message: `${highTension.pair} tension at ${highTension.score}`,
        triggeredAt: now,
        data: { pair: highTension.pair, score: highTension.score },
      });
    }

    // Rule 2: Mass thermal activity
    const firmsCount = (firmsRes.data || []).length;
    if (firmsCount > 50) {
      rulesFired++;
      alerts.push({
        id: "thermal-mass",
        rule: "MASS THERMAL ACTIVITY",
        severity: firmsCount > 200 ? "critical" : "warning",
        message: `${firmsCount} FIRMS hotspots detected`,
        triggeredAt: now,
        data: { count: firmsCount },
      });
    }

    // Rule 3: Flight anomaly
    const milFlights = (flightsRes.counts?.military || 0) + (flightsRes.counts?.unknown || 0);
    if (milFlights > 10) {
      rulesFired++;
      alerts.push({
        id: "flight-anomaly",
        rule: "FLIGHT ANOMALY",
        severity: milFlights > 25 ? "critical" : "warning",
        message: `${milFlights} military/unknown flights in theater`,
        triggeredAt: now,
        data: { military: flightsRes.counts?.military || 0, unknown: flightsRes.counts?.unknown || 0 },
      });
    }

    // Rule 4: OREF active
    if (orefRes.active) {
      rulesFired++;
      alerts.push({
        id: "oref-active",
        rule: "OREF ACTIVE",
        severity: "critical",
        message: `Israel Home Front Command active alerts`,
        triggeredAt: now,
        data: { alertCount: (orefRes.alerts || []).length },
      });
    }

    // Rule 5: Critical threat
    const threatLevel = analysisRes.overallThreat || "unknown";
    if (threatLevel === "critical" || threatLevel === "high") {
      rulesFired++;
      alerts.push({
        id: "threat-level",
        rule: "CRITICAL THREAT",
        severity: threatLevel === "critical" ? "critical" : "warning",
        message: `Threat assessment: ${threatLevel.toUpperCase()}`,
        triggeredAt: now,
        data: { level: threatLevel, anomalies: analysisRes.anomalyCount || 0 },
      });
    }

    // Rule 6: Casualty surge
    const totalCasualties = Object.values(casualtiesRes.totals || {}).reduce((a: number, b: unknown) => a + (Number(b) || 0), 0);
    if (totalCasualties > 100) {
      rulesFired++;
      alerts.push({
        id: "casualty-surge",
        rule: "CASUALTY SURGE",
        severity: totalCasualties > 500 ? "critical" : "warning",
        message: `~${totalCasualties.toLocaleString()} reported casualties in 72h`,
        triggeredAt: now,
        data: casualtiesRes.totals,
      });
    }

    // Rule 7: Multi-signal convergence
    if (rulesFired >= 3) {
      alerts.unshift({
        id: "convergence",
        rule: "MULTI-SIGNAL CONVERGENCE",
        severity: "critical",
        message: `${rulesFired} alert rules triggered simultaneously — elevated risk`,
        triggeredAt: now,
        data: { rulesTriggered: rulesFired, rules: alerts.map((a) => a.rule) },
      });
    }

    const highestSeverity = alerts.some((a) => a.severity === "critical") ? "critical"
      : alerts.some((a) => a.severity === "warning") ? "warning" : "info";

    return NextResponse.json({
      alerts,
      activeCount: alerts.length,
      highestSeverity,
      timestamp: now,
    });
  } catch (error) {
    console.error("Alerts error:", error instanceof Error ? error.message : "Unknown");
    return NextResponse.json({ alerts: [], activeCount: 0, highestSeverity: "info", error: "Evaluation failed" });
  }
}
