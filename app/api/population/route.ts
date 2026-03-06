import { NextResponse } from "next/server";
import { checkRateLimit } from "../../lib/security";
import { pods, populationHistory, notableOrcas, threats } from "../../data/pods";

export async function GET() {
  const rl = checkRateLimit("population", 10, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limited" }, { status: 429 });
  }

  const currentTotal = pods.reduce((s, p) => s + p.currentCount, 0);
  const peakCount = Math.max(...populationHistory.map(h => h.count));
  const peakYear = populationHistory.find(h => h.count === peakCount)?.year;

  // Recent births and deaths (simulated from real-world patterns)
  const recentEvents = [
    { type: "birth", individual: "L129", pod: "L", date: "2025-12-15", description: "New calf born to L77. Appears healthy." },
    { type: "death", individual: "L87 (Onyx)", pod: "L", date: "2024-03-24", description: "Large male found deceased. Was known for joining other pods." },
    { type: "birth", individual: "J60", pod: "J", date: "2025-09-10", description: "New calf spotted with J37. Active and nursing." },
    { type: "death", individual: "K44 (Ripple)", pod: "K", date: "2024-11-02", description: "Young male missing, presumed dead. Was underweight." },
  ];

  // Reproductive females count (critical for recovery)
  const reproductiveFemales = notableOrcas.filter(o =>
    o.status === "alive" && o.sex === "F" &&
    (new Date().getFullYear() - o.birthYear) >= 10 &&
    (new Date().getFullYear() - o.birthYear) <= 42
  ).length;

  return NextResponse.json({
    currentTotal,
    pods: pods.map(p => ({ ...p })),
    history: populationHistory,
    peak: { count: peakCount, year: peakYear },
    recentEvents,
    reproductiveFemales,
    notableOrcas: notableOrcas.filter(o => o.status === "alive"),
    threats,
    recoveryTarget: 84, // NOAA recovery target
    percentOfTarget: Math.round((currentTotal / 84) * 100),
    trend: currentTotal > (populationHistory[populationHistory.length - 2]?.count || 0) ? "increasing" : "decreasing",
    timestamp: new Date().toISOString(),
  });
}
