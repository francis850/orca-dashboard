"use client";

import { useEffect, useState } from "react";

interface Restriction {
  title: string;
  url: string;
  source: string;
  date: string;
  location: string;
  type: "closure" | "restriction" | "notam" | "no-fly";
}

const TYPE_STYLES: Record<string, { color: string; label: string }> = {
  "no-fly": { color: "text-red-400 bg-red-900/30", label: "NO-FLY" },
  closure: { color: "text-orange-400 bg-orange-900/30", label: "CLOSED" },
  notam: { color: "text-yellow-400 bg-yellow-900/30", label: "NOTAM" },
  restriction: { color: "text-zinc-400 bg-zinc-800/30", label: "RESTRICT" },
};

export default function NOTAMs() {
  const [restrictions, setRestrictions] = useState<Restriction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = () => {
      fetch("/api/notams")
        .then((r) => r.json())
        .then((d) => { setRestrictions(d.restrictions || []); setLoading(false); })
        .catch(() => setLoading(false));
    };
    load();
    const interval = setInterval(load, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  if (loading) return <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-zinc-600 text-xs">Scanning airspace...</div>;

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{"\u2708"} Airspace / NOTAMs</h3>
        <span className="text-[8px] text-zinc-600">{restrictions.length} reports</span>
      </div>
      <div className="space-y-1 max-h-40 overflow-y-auto">
        {restrictions.length === 0 && <div className="text-[9px] text-zinc-600">No airspace restrictions detected</div>}
        {restrictions.map((r, i) => {
          const style = TYPE_STYLES[r.type] || TYPE_STYLES.restriction;
          return (
            <a key={i} href={r.url} target="_blank" rel="noopener noreferrer" className="block bg-zinc-800/50 rounded px-1.5 py-1 hover:bg-zinc-800">
              <div className="flex items-center gap-1.5">
                <span className={`text-[7px] px-1 rounded ${style.color}`}>{style.label}</span>
                <span className="text-[7px] text-cyan-500 bg-cyan-900/20 px-1 rounded">{r.location}</span>
                <span className="text-[7px] text-zinc-600 ml-auto">{r.date}</span>
              </div>
              <div className="text-[9px] text-zinc-400 line-clamp-1 mt-0.5">{r.title}</div>
            </a>
          );
        })}
      </div>
      <div className="text-[6px] text-zinc-700 mt-1.5">GDELT airspace intelligence | 72h window</div>
    </div>
  );
}
