"use client";

import { useEffect, useState } from "react";

interface VesselData {
  totalInHabitat: number;
  byType: Record<string, number>;
  noiseImpact: string;
  slowdownZones: Array<{ name: string; active: boolean; speedLimit: number }>;
  recentIncidents: Array<{ type: string; description: string; date: string }>;
}

const IMPACT_STYLES: Record<string, string> = {
  critical: "text-red-400 bg-red-900/30",
  high: "text-orange-400 bg-orange-900/30",
  moderate: "text-yellow-400 bg-yellow-900/30",
  low: "text-green-400 bg-green-900/30",
};

export default function VesselTraffic() {
  const [data, setData] = useState<VesselData | null>(null);

  useEffect(() => {
    const load = () => fetch("/api/vessels").then(r => r.json()).then(d => setData(d)).catch(() => {});
    load();
    const interval = setInterval(load, 2 * 60000);
    return () => clearInterval(interval);
  }, []);

  if (!data) return <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-zinc-600 text-xs">Loading vessel data...</div>;

  const sortedTypes = Object.entries(data.byType).sort((a, b) => b[1] - a[1]);

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Vessel Traffic</h3>
        <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded ${IMPACT_STYLES[data.noiseImpact] || ""}`}>
          NOISE: {data.noiseImpact.toUpperCase()}
        </span>
      </div>

      <div className="flex items-baseline gap-2 mb-2">
        <span className="text-2xl font-bold font-mono text-cyan-400">{data.totalInHabitat}</span>
        <span className="text-[9px] text-zinc-600">vessels in critical habitat</span>
      </div>

      {/* Vessel type breakdown */}
      <div className="space-y-0.5 mb-2">
        {sortedTypes.map(([type, count]) => (
          <div key={type} className="flex items-center gap-2">
            <span className="text-[8px] text-zinc-500 w-24 truncate">{type}</span>
            <div className="flex-1 h-1 bg-zinc-800 rounded-full overflow-hidden">
              <div className="h-full bg-cyan-500/60 rounded-full" style={{ width: `${(count / data.totalInHabitat) * 100}%` }} />
            </div>
            <span className="text-[8px] text-zinc-400 font-mono w-4 text-right">{count}</span>
          </div>
        ))}
      </div>

      {/* Slowdown zones */}
      <div className="mb-2">
        <div className="text-[7px] text-zinc-500 uppercase mb-0.5">Slowdown Zones (ECHO Program)</div>
        <div className="flex flex-wrap gap-1">
          {data.slowdownZones.map((z, i) => (
            <span key={i} className={`text-[7px] px-1 py-0.5 rounded ${z.active ? "text-green-400 bg-green-900/20" : "text-zinc-600 bg-zinc-800/30"}`}>
              {z.name.split(" (")[0]} {z.active ? `${z.speedLimit}kt` : "off"}
            </span>
          ))}
        </div>
      </div>

      {/* Recent incidents */}
      {data.recentIncidents.length > 0 && (
        <div className="space-y-0.5">
          {data.recentIncidents.map((inc, i) => (
            <div key={i} className="text-[8px] text-amber-400 bg-amber-900/15 rounded px-1.5 py-0.5">
              {inc.description}
            </div>
          ))}
        </div>
      )}

      <div className="text-[6px] text-zinc-700 mt-1.5">AIS data | ECHO voluntary slowdown | Min 200yd from orcas</div>
    </div>
  );
}
