"use client";

import { useEffect, useState } from "react";

interface SalmonRun {
  river: string;
  species: string;
  count: number;
  historicalAvg: number;
  percentOfAvg: number;
  status: string;
}

interface SalmonData {
  runs: SalmonRun[];
  chinookSummary: { avgPercentOfHistorical: number; criticalRivers: number; totalRivers: number; overallStatus: string };
  news: Array<{ title: string; url: string }>;
}

const STATUS_COLORS: Record<string, string> = {
  critical: "text-red-400 bg-red-900/30",
  below_average: "text-orange-400 bg-orange-900/30",
  average: "text-yellow-400 bg-yellow-900/30",
  above_average: "text-green-400 bg-green-900/30",
};

export default function SalmonRuns() {
  const [data, setData] = useState<SalmonData | null>(null);

  useEffect(() => {
    fetch("/api/salmon").then(r => r.json()).then(d => setData(d)).catch(() => {});
  }, []);

  if (!data) return <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-zinc-600 text-xs">Loading salmon data...</div>;

  const chinookRuns = data.runs.filter(r => r.species === "chinook");

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Chinook Salmon Runs</h3>
        <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded ${data.chinookSummary.overallStatus === "CRITICAL" ? "text-red-400 bg-red-900/30" : data.chinookSummary.overallStatus === "BELOW AVERAGE" ? "text-orange-400 bg-orange-900/30" : "text-green-400 bg-green-900/30"}`}>
          {data.chinookSummary.overallStatus}
        </span>
      </div>

      {/* Overall Chinook health */}
      <div className="flex items-baseline gap-2 mb-2">
        <span className="text-2xl font-bold font-mono text-orange-400">{data.chinookSummary.avgPercentOfHistorical}%</span>
        <span className="text-[9px] text-zinc-600">of historical average</span>
      </div>

      {/* River-by-river breakdown */}
      <div className="space-y-1 max-h-40 overflow-y-auto">
        {chinookRuns.map((run, i) => (
          <div key={i} className="bg-black/30 rounded px-2 py-1">
            <div className="flex justify-between items-center">
              <span className="text-[9px] text-zinc-300 font-medium">{run.river}</span>
              <span className={`text-[7px] font-bold px-1 rounded ${STATUS_COLORS[run.status] || ""}`}>
                {run.status.replace(/_/g, " ").toUpperCase()}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <div className="flex-1 h-1 bg-zinc-800 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${run.percentOfAvg < 50 ? "bg-red-500" : run.percentOfAvg < 70 ? "bg-orange-500" : run.percentOfAvg < 90 ? "bg-yellow-500" : "bg-green-500"}`}
                  style={{ width: `${Math.min(100, run.percentOfAvg)}%` }}
                />
              </div>
              <span className="text-[7px] text-zinc-500 font-mono w-8 text-right">{run.percentOfAvg}%</span>
            </div>
            <div className="text-[7px] text-zinc-600 mt-0.5">
              {run.count.toLocaleString()} / {run.historicalAvg.toLocaleString()} avg
            </div>
          </div>
        ))}
      </div>

      {/* Salmon news */}
      {data.news.length > 0 && (
        <div className="mt-2 space-y-0.5">
          {data.news.slice(0, 2).map((n, i) => (
            <a key={i} href={n.url} target="_blank" rel="noopener noreferrer" className="block text-[8px] text-cyan-400 hover:text-cyan-300 truncate">
              {n.title}
            </a>
          ))}
        </div>
      )}

      <div className="text-[6px] text-zinc-700 mt-1.5">WDFW / Columbia Basin Research | {data.chinookSummary.criticalRivers} critical rivers | Primary prey for SRKW</div>
    </div>
  );
}
