"use client";

import { useEffect, useState } from "react";

interface CongressItem {
  title: string;
  type: string;
  url: string;
  date: string;
  chamber: string;
  relevance: string;
}

const REL_STYLES: Record<string, { color: string; label: string }> = {
  war_powers: { color: "text-red-400 bg-red-900/30", label: "WAR PWR" },
  authorization: { color: "text-red-400 bg-red-900/30", label: "AUTH" },
  sanctions: { color: "text-orange-400 bg-orange-900/30", label: "SANCT" },
  defense_spending: { color: "text-yellow-400 bg-yellow-900/30", label: "DEF $" },
  ceasefire: { color: "text-green-400 bg-green-900/30", label: "PEACE" },
  general: { color: "text-zinc-400 bg-zinc-800/30", label: "GEN" },
};

export default function CongressTracker() {
  const [items, setItems] = useState<CongressItem[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/congress")
      .then((r) => r.json())
      .then((d) => { setItems(d.items || []); setCounts(d.counts || {}); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  if (loading) return <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-zinc-600 text-xs">Scanning Congress...</div>;

  const escalation = (counts.war_powers || 0) + (counts.authorization || 0);
  const deescalation = counts.ceasefire || 0;

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{"\uD83C\uDFDB"} Congress</h3>
        <span className="text-[8px] text-zinc-600">{items.length} bills</span>
      </div>

      {/* Signal bar */}
      {(escalation > 0 || deescalation > 0) && (
        <div className="flex gap-1 mb-2">
          {escalation > 0 && <span className="text-[7px] text-red-400 bg-red-900/20 px-1.5 py-0.5 rounded">{escalation} escalation bills</span>}
          {deescalation > 0 && <span className="text-[7px] text-green-400 bg-green-900/20 px-1.5 py-0.5 rounded">{deescalation} peace/ceasefire</span>}
          {counts.sanctions ? <span className="text-[7px] text-orange-400 bg-orange-900/20 px-1.5 py-0.5 rounded">{counts.sanctions} sanctions</span> : null}
        </div>
      )}

      <div className="space-y-1 max-h-40 overflow-y-auto">
        {items.length === 0 && <div className="text-[9px] text-zinc-600">No Iran-related legislation found</div>}
        {items.map((item, i) => {
          const style = REL_STYLES[item.relevance] || REL_STYLES.general;
          return (
            <a key={i} href={item.url} target="_blank" rel="noopener noreferrer" className="block bg-zinc-800/50 rounded px-1.5 py-1 hover:bg-zinc-800">
              <div className="flex items-center gap-1.5">
                <span className={`text-[7px] px-1 rounded ${style.color}`}>{style.label}</span>
                <span className="text-[7px] text-zinc-600">{item.chamber}</span>
                <span className="text-[7px] text-zinc-600 ml-auto">{item.date}</span>
              </div>
              <div className="text-[9px] text-zinc-400 line-clamp-1 mt-0.5">{item.title}</div>
            </a>
          );
        })}
      </div>
      <div className="text-[6px] text-zinc-700 mt-1.5">Congress.gov API | War powers + sanctions + ceasefire bills</div>
    </div>
  );
}
