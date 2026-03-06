"use client";

import { useEffect, useState } from "react";

interface Sighting {
  id: string;
  species: string;
  pod?: string;
  count: number;
  location: string;
  date: string;
  source: string;
  description: string;
  behavior?: string;
}

const POD_COLORS: Record<string, string> = { J: "text-blue-400 bg-blue-900/30", K: "text-green-400 bg-green-900/30", L: "text-yellow-400 bg-yellow-900/30" };
const SOURCE_COLORS: Record<string, string> = {
  "Orca Network": "text-purple-400 bg-purple-900/30",
  "Whale Museum": "text-cyan-400 bg-cyan-900/30",
  "DFO Canada": "text-red-400 bg-red-900/30",
  "PNW Orca Facebook": "text-blue-400 bg-blue-900/30",
  "Puget Sound FB": "text-blue-400 bg-blue-900/30",
  "WhaleAlert": "text-green-400 bg-green-900/30",
  "News": "text-zinc-400 bg-zinc-800/30",
};

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return `${Math.floor(hrs / 24)}d`;
}

export default function SightingsFeed() {
  const [sightings, setSightings] = useState<Sighting[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = () => {
      fetch("/api/sightings")
        .then(r => r.json())
        .then(d => { setSightings(d.sightings || []); setTotal(d.total || 0); setLoading(false); })
        .catch(() => setLoading(false));
    };
    load();
    const interval = setInterval(load, 5 * 60000);
    return () => clearInterval(interval);
  }, []);

  if (loading) return <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-zinc-600 text-xs">Scanning sightings...</div>;

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Sighting Reports</h3>
        <span className="text-[8px] text-zinc-600">{total} reports</span>
      </div>

      <div className="space-y-1 max-h-52 overflow-y-auto">
        {sightings.length === 0 && <div className="text-[9px] text-zinc-600">No recent sightings</div>}
        {sightings.map(s => (
          <div key={s.id} className="bg-black/30 rounded px-2 py-1.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              {s.pod && <span className={`text-[7px] font-bold px-1 rounded ${POD_COLORS[s.pod] || ""}`}>{s.pod} Pod</span>}
              {!s.pod && s.species !== "orca" && <span className="text-[7px] text-zinc-400 bg-zinc-800/50 px-1 rounded">{s.species}</span>}
              {s.count > 0 && <span className="text-[7px] text-purple-400">{s.count} animals</span>}
              {s.behavior && <span className="text-[7px] text-cyan-400 bg-cyan-900/20 px-1 rounded">{s.behavior}</span>}
              <span className="text-[7px] text-zinc-600 ml-auto">{timeAgo(s.date)}</span>
            </div>
            <div className="text-[9px] text-zinc-400 mt-0.5 line-clamp-2">{s.description}</div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-[7px] text-zinc-600">{s.location}</span>
              <span className={`text-[6px] px-1 rounded ml-auto ${SOURCE_COLORS[s.source] || "text-zinc-500 bg-zinc-800/30"}`}>{s.source}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="text-[6px] text-zinc-700 mt-1.5">Orca Network | WhaleAlert | PNW Facebook Groups | News | 5min refresh</div>
    </div>
  );
}
