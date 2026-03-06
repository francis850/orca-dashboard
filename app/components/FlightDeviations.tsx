"use client";

import { useEffect, useState } from "react";

interface DeviationData {
  conflictZone: { totalFlights: number; commercial: number; military: number };
  detour: { southernRoute: number };
  deviationScore: number;
  status: string;
  signals: string[];
}

const STATUS_STYLES: Record<string, string> = {
  "AIRSPACE AVOIDED": "text-red-400 bg-red-900/30",
  "SIGNIFICANT REROUTING": "text-orange-400 bg-orange-900/30",
  "PARTIAL DEVIATION": "text-yellow-400 bg-yellow-900/30",
  "NORMAL ROUTING": "text-green-400 bg-green-900/30",
  "UNKNOWN": "text-zinc-500 bg-zinc-800/30",
};

export default function FlightDeviations() {
  const [data, setData] = useState<DeviationData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = () => {
      fetch("/api/flight-deviations")
        .then((r) => r.json())
        .then((d) => { setData(d); setLoading(false); })
        .catch(() => setLoading(false));
    };
    load();
    const interval = setInterval(load, 2 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  if (loading) return <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-zinc-600 text-xs">Checking flight routes...</div>;
  if (!data) return null;

  const barWidth = Math.min(100, data.deviationScore);
  const barColor = data.deviationScore >= 75 ? "bg-red-500" : data.deviationScore >= 50 ? "bg-orange-500" : data.deviationScore >= 25 ? "bg-yellow-500" : "bg-green-500";

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{"\u2708"} Route Deviations</h3>
        <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded ${STATUS_STYLES[data.status] || STATUS_STYLES.UNKNOWN}`}>{data.status}</span>
      </div>

      {/* Deviation score bar */}
      <div className="mb-2">
        <div className="flex justify-between text-[7px] text-zinc-600 mb-0.5">
          <span>Deviation Score</span>
          <span>{data.deviationScore}%</span>
        </div>
        <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
          <div className={`h-full rounded-full ${barColor}`} style={{ width: `${barWidth}%` }} />
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-3 gap-1 mb-2">
        <div className="bg-black/30 rounded px-1.5 py-1 text-center">
          <div className="text-sm font-bold font-mono text-cyan-400">{data.conflictZone.commercial}</div>
          <div className="text-[6px] text-zinc-600">COMMERCIAL</div>
          <div className="text-[6px] text-zinc-700">over Iran/Iraq</div>
        </div>
        <div className="bg-black/30 rounded px-1.5 py-1 text-center">
          <div className="text-sm font-bold font-mono text-orange-400">{data.conflictZone.military}</div>
          <div className="text-[6px] text-zinc-600">MILITARY</div>
          <div className="text-[6px] text-zinc-700">in zone</div>
        </div>
        <div className="bg-black/30 rounded px-1.5 py-1 text-center">
          <div className="text-sm font-bold font-mono text-yellow-400">{data.detour.southernRoute}</div>
          <div className="text-[6px] text-zinc-600">DETOUR</div>
          <div className="text-[6px] text-zinc-700">southern route</div>
        </div>
      </div>

      {/* Signals */}
      {data.signals.length > 0 && (
        <div className="space-y-0.5 mb-1">
          {data.signals.map((s, i) => (
            <div key={i} className="text-[8px] text-amber-400 bg-amber-900/15 rounded px-1.5 py-0.5">{s}</div>
          ))}
        </div>
      )}

      <div className="text-[6px] text-zinc-700 mt-1">OpenSky | Commercial flights over conflict zone vs southern detour | 2min refresh</div>
    </div>
  );
}
