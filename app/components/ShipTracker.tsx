"use client";

import { useEffect, useState } from "react";

interface ShippingData {
  articles: { title: string; url: string; source: string; date: string; type: string }[];
  metrics: { incidents: number; seizures: number; escorts: number; blockades: number; attacks: number };
  threatLevel: string;
}

const TYPE_STYLES: Record<string, { color: string; label: string }> = {
  seizure: { color: "text-red-400 bg-red-900/30", label: "SEIZED" },
  attack: { color: "text-red-400 bg-red-900/30", label: "ATTACK" },
  blockade: { color: "text-orange-400 bg-orange-900/30", label: "BLOCK" },
  escort: { color: "text-yellow-400 bg-yellow-900/30", label: "ESCORT" },
  general: { color: "text-zinc-400 bg-zinc-800/30", label: "INTEL" },
};

const THREAT_COLORS: Record<string, string> = {
  normal: "text-green-400", elevated: "text-yellow-400", high: "text-orange-400", critical: "text-red-400",
};

export default function ShipTracker() {
  const [data, setData] = useState<ShippingData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = () => {
      fetch("/api/shipping")
        .then((r) => r.json())
        .then((d) => { setData(d); setLoading(false); })
        .catch(() => setLoading(false));
    };
    load();
    const interval = setInterval(load, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  if (loading) return <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-zinc-600 text-xs">Scanning maritime...</div>;
  if (!data) return null;

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{"\u2693"} Maritime Intel</h3>
        <span className={`text-[8px] font-bold ${THREAT_COLORS[data.threatLevel] || "text-zinc-500"}`}>{data.threatLevel?.toUpperCase()}</span>
      </div>
      <div className="grid grid-cols-4 gap-1 mb-2">
        {([["Attacks", data.metrics.attacks, "text-red-400"], ["Seized", data.metrics.seizures, "text-orange-400"], ["Escorts", data.metrics.escorts, "text-yellow-400"], ["Reports", data.metrics.incidents, "text-zinc-400"]] as const).map(([label, count, color]) => (
          <div key={label} className="bg-black/30 rounded px-1 py-1 text-center">
            <div className={`text-sm font-bold font-mono ${color}`}>{count}</div>
            <div className="text-[7px] text-zinc-600">{label}</div>
          </div>
        ))}
      </div>
      <div className="space-y-1 max-h-32 overflow-y-auto">
        {data.articles.slice(0, 10).map((a, i) => {
          const style = TYPE_STYLES[a.type] || TYPE_STYLES.general;
          return (
            <a key={i} href={a.url} target="_blank" rel="noopener noreferrer" className="block bg-zinc-800/50 rounded px-1.5 py-1 hover:bg-zinc-800">
              <div className="flex items-center gap-1.5">
                <span className={`text-[7px] px-1 rounded ${style.color}`}>{style.label}</span>
                <span className="text-[7px] text-zinc-600">{a.date}</span>
              </div>
              <div className="text-[9px] text-zinc-400 line-clamp-1 mt-0.5">{a.title}</div>
            </a>
          );
        })}
      </div>
      <div className="text-[6px] text-zinc-700 mt-1.5">GDELT maritime intelligence | 72h</div>
    </div>
  );
}
