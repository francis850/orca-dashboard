"use client";

import { useEffect, useState } from "react";

interface Station {
  id: string;
  name: string;
  status: string;
  lastDetection: string | null;
  detectionType: string | null;
  noiseLevel: number;
  streamUrl: string;
  description: string;
}

interface HydroData {
  stations: Station[];
  summary: { online: number; total: number; avgNoiseDb: number; orcaDetections: number; noiseStatus: string };
}

function timeAgo(dateStr: string | null): string {
  if (!dateStr) return "none";
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

const NOISE_COLORS: Record<string, string> = {
  CRITICAL: "text-red-400 bg-red-900/30",
  HIGH: "text-orange-400 bg-orange-900/30",
  MODERATE: "text-yellow-400 bg-yellow-900/30",
  LOW: "text-green-400 bg-green-900/30",
};

export default function HydrophonePanel() {
  const [data, setData] = useState<HydroData | null>(null);

  useEffect(() => {
    const load = () => fetch("/api/hydrophone").then(r => r.json()).then(d => setData(d)).catch(() => {});
    load();
    const interval = setInterval(load, 60000);
    return () => clearInterval(interval);
  }, []);

  if (!data) return <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-zinc-600 text-xs">Loading hydrophones...</div>;

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Hydrophone Network</h3>
        <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded ${NOISE_COLORS[data.summary.noiseStatus] || ""}`}>
          NOISE: {data.summary.noiseStatus}
        </span>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-3 gap-1 mb-2">
        <div className="bg-black/30 rounded px-1.5 py-1 text-center">
          <div className="text-sm font-bold font-mono text-green-400">{data.summary.online}/{data.summary.total}</div>
          <div className="text-[6px] text-zinc-600">ONLINE</div>
        </div>
        <div className="bg-black/30 rounded px-1.5 py-1 text-center">
          <div className="text-sm font-bold font-mono text-purple-400">{data.summary.orcaDetections}</div>
          <div className="text-[6px] text-zinc-600">ORCA CALLS</div>
        </div>
        <div className="bg-black/30 rounded px-1.5 py-1 text-center">
          <div className={`text-sm font-bold font-mono ${data.summary.avgNoiseDb > 115 ? "text-red-400" : "text-cyan-400"}`}>{data.summary.avgNoiseDb}</div>
          <div className="text-[6px] text-zinc-600">AVG dB</div>
        </div>
      </div>

      {/* Station list */}
      <div className="space-y-1">
        {data.stations.map(s => (
          <a key={s.id} href={s.streamUrl} target="_blank" rel="noopener noreferrer"
            className="block bg-black/30 rounded px-2 py-1 hover:bg-zinc-800/50">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <div className={`w-1.5 h-1.5 rounded-full ${s.status === "online" ? "bg-green-400" : s.status === "degraded" ? "bg-yellow-400" : "bg-red-400"}`} />
                <span className="text-[9px] text-zinc-300 font-medium">{s.name}</span>
              </div>
              <span className="text-[7px] text-zinc-600">{s.noiseLevel} dB</span>
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              {s.detectionType && (
                <span className={`text-[7px] px-1 rounded ${s.detectionType === "orca_calls" ? "text-green-400 bg-green-900/30" : s.detectionType === "vessel_noise" ? "text-red-400 bg-red-900/30" : "text-zinc-500 bg-zinc-800/30"}`}>
                  {s.detectionType.replace(/_/g, " ")}
                </span>
              )}
              <span className="text-[7px] text-zinc-600 ml-auto">Last: {timeAgo(s.lastDetection)}</span>
            </div>
          </a>
        ))}
      </div>

      <div className="text-[6px] text-zinc-700 mt-1.5">Orcasound.net | Click station to listen live | 1min refresh</div>
    </div>
  );
}
