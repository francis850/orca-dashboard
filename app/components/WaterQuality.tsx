"use client";

import { useEffect, useState } from "react";

interface WaterStation {
  name: string;
  dissolvedOxygen: number;
  temperature: number;
  salinity: number;
  pH: number;
  turbidity: number;
  status: string;
}

interface WQData {
  stations: WaterStation[];
  summary: { avgDissolvedOxygen: number; criticalZones: number; overallStatus: string; hoodCanalAlert: boolean };
}

export default function WaterQuality() {
  const [data, setData] = useState<WQData | null>(null);

  useEffect(() => {
    fetch("/api/water-quality").then(r => r.json()).then(d => setData(d)).catch(() => {});
  }, []);

  if (!data) return <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-zinc-600 text-xs">Loading water quality...</div>;

  const statusColor = (s: string) => s === "critical" ? "text-red-400" : s === "poor" ? "text-orange-400" : s === "fair" ? "text-yellow-400" : "text-green-400";

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Water Quality</h3>
        <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded ${data.summary.overallStatus === "GOOD" ? "text-green-400 bg-green-900/30" : data.summary.overallStatus === "FAIR" ? "text-yellow-400 bg-yellow-900/30" : "text-red-400 bg-red-900/30"}`}>
          {data.summary.overallStatus}
        </span>
      </div>

      {data.summary.hoodCanalAlert && (
        <div className="text-[8px] text-red-400 bg-red-900/15 rounded px-1.5 py-1 mb-2">
          Hood Canal hypoxia alert: Dissolved oxygen critically low ({data.stations.find(s => s.name === "Hood Canal")?.dissolvedOxygen} mg/L)
        </div>
      )}

      <div className="grid grid-cols-2 gap-1 mb-2">
        <div className="bg-black/30 rounded px-1.5 py-1 text-center">
          <div className="text-sm font-bold font-mono text-cyan-400">{data.summary.avgDissolvedOxygen}</div>
          <div className="text-[6px] text-zinc-600">AVG DO (mg/L)</div>
        </div>
        <div className="bg-black/30 rounded px-1.5 py-1 text-center">
          <div className={`text-sm font-bold font-mono ${data.summary.criticalZones > 0 ? "text-red-400" : "text-green-400"}`}>{data.summary.criticalZones}</div>
          <div className="text-[6px] text-zinc-600">CRITICAL ZONES</div>
        </div>
      </div>

      <div className="space-y-0.5 max-h-32 overflow-y-auto">
        {data.stations.map((s, i) => (
          <div key={i} className="flex items-center justify-between bg-black/20 rounded px-1.5 py-0.5">
            <span className="text-[8px] text-zinc-300 w-28 truncate">{s.name}</span>
            <span className={`text-[7px] font-mono ${s.dissolvedOxygen < 4 ? "text-red-400" : s.dissolvedOxygen < 6 ? "text-yellow-400" : "text-green-400"}`}>
              {s.dissolvedOxygen} DO
            </span>
            <span className="text-[7px] text-zinc-500 font-mono">{s.temperature}°C</span>
            <span className={`text-[7px] font-bold ${statusColor(s.status)}`}>{s.status[0].toUpperCase()}</span>
          </div>
        ))}
      </div>

      <div className="text-[6px] text-zinc-700 mt-1.5">WA Ecology | NOAA | DO &gt; 5 mg/L healthy for marine life</div>
    </div>
  );
}
