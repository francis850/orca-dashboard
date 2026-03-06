"use client";

import { useEffect, useState } from "react";

interface HistoricalData {
  current: { tension: number; thermalHotspots: number; militaryFlights: number; threatLevel: string };
  baseline: {
    duringAttack: { tensionPeak: number; firmsPeak: number; flightPeak: number };
  };
  similarity: { tension: number; thermal: number; flights: number; overall: number };
  phase: string;
}

const PHASE_STYLES: Record<string, { color: string; label: string }> = {
  "exceeds-baseline": { color: "text-red-400 bg-red-900/30", label: "EXCEEDS APR 2024" },
  "active-conflict": { color: "text-red-400 bg-red-900/30", label: "ACTIVE CONFLICT" },
  "pre-escalation": { color: "text-orange-400 bg-orange-900/30", label: "PRE-ESCALATION" },
  "elevated-baseline": { color: "text-yellow-400 bg-yellow-900/30", label: "ELEVATED" },
  "below-baseline": { color: "text-green-400 bg-green-900/30", label: "BELOW BASELINE" },
  unknown: { color: "text-zinc-500 bg-zinc-800/30", label: "LOADING" },
};

function simColor(pct: number): string {
  if (pct > 75) return "bg-red-500";
  if (pct > 50) return "bg-orange-500";
  if (pct > 25) return "bg-yellow-500";
  return "bg-green-500";
}

export default function HistoricalComparison() {
  const [data, setData] = useState<HistoricalData | null>(null);

  useEffect(() => {
    const load = () => {
      fetch("/api/historical")
        .then((r) => r.json())
        .then((d) => setData(d))
        .catch(() => {});
    };
    load();
    const interval = setInterval(load, 2 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  if (!data) return <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-zinc-600 text-xs">Loading comparison...</div>;

  const phase = PHASE_STYLES[data.phase] || PHASE_STYLES.unknown;
  const bars = [
    { label: "Tension", current: data.current?.tension || 0, baseline: data.baseline?.duringAttack?.tensionPeak || 95, sim: data.similarity?.tension || 0 },
    { label: "Thermal", current: data.current?.thermalHotspots || 0, baseline: data.baseline?.duringAttack?.firmsPeak || 180, sim: data.similarity?.thermal || 0 },
    { label: "Flights", current: data.current?.militaryFlights || 0, baseline: data.baseline?.duringAttack?.flightPeak || 45, sim: data.similarity?.flights || 0 },
  ];

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">vs APR 2024</h3>
        <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded ${phase.color}`}>{phase.label}</span>
      </div>

      {/* Overall similarity meter */}
      <div className="mb-2">
        <div className="flex justify-between text-[8px] text-zinc-500 mb-0.5">
          <span>Pattern Match</span>
          <span className={data.similarity.overall > 70 ? "text-red-400 font-bold" : "text-zinc-400"}>{data.similarity.overall}%</span>
        </div>
        <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
          <div className={`h-full rounded-full transition-all ${simColor(data.similarity.overall)}`} style={{ width: `${Math.min(100, data.similarity.overall)}%` }} />
        </div>
      </div>

      {/* Comparison bars */}
      <div className="space-y-1.5">
        {bars.map((b) => (
          <div key={b.label}>
            <div className="flex justify-between text-[7px] text-zinc-600 mb-0.5">
              <span>{b.label}</span>
              <span>{b.current} / {b.baseline}</span>
            </div>
            <div className="flex gap-0.5 h-1.5">
              <div className="flex-1 bg-zinc-800 rounded-full overflow-hidden">
                <div className="h-full bg-zinc-600 rounded-full" style={{ width: `${Math.min(100, (b.baseline / Math.max(b.baseline, b.current)) * 100)}%` }} />
              </div>
              <div className="flex-1 bg-zinc-800 rounded-full overflow-hidden">
                <div className={`h-full rounded-full ${simColor(b.sim)}`} style={{ width: `${Math.min(100, b.sim)}%` }} />
              </div>
            </div>
            <div className="flex justify-between text-[6px] text-zinc-700">
              <span>Apr 2024</span>
              <span>Current</span>
            </div>
          </div>
        ))}
      </div>

      {data.similarity.overall > 70 && (
        <div className="mt-2 text-[8px] text-red-400 bg-red-900/20 rounded p-1.5">
          PATTERN MATCH: Current situation resembles escalation phase of April 2024 exchange
        </div>
      )}
      <div className="text-[6px] text-zinc-700 mt-1.5">Baseline: April 13-14, 2024 Iran-Israel exchange</div>
    </div>
  );
}
