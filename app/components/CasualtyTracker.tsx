"use client";

import { useEffect, useState } from "react";

interface CasualtyReport {
  title: string;
  url: string;
  source: string;
  date: string;
  extractedNumber: number;
  context: string;
  side: "iran" | "us_coalition" | "civilian" | "unknown";
}

const sideColors: Record<string, { text: string; bg: string; label: string }> = {
  civilian: { text: "text-yellow-400", bg: "bg-yellow-900/30", label: "CIVILIAN" },
  iran: { text: "text-red-400", bg: "bg-red-900/30", label: "IRANIAN" },
  us_coalition: { text: "text-blue-400", bg: "bg-blue-900/30", label: "US/COALITION" },
  unknown: { text: "text-zinc-500", bg: "bg-zinc-800/30", label: "UNATTRIBUTED" },
};

export default function CasualtyTracker() {
  const [reports, setReports] = useState<CasualtyReport[]>([]);
  const [totals, setTotals] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/casualties")
      .then((r) => r.json())
      .then((d) => {
        setReports(d.reports || []);
        setTotals(d.totals || {});
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const grandTotal = Object.values(totals).reduce((a, b) => a + b, 0);

  if (loading) return <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-zinc-600 text-xs">Loading casualty data...</div>;

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 flex flex-col">
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Reported Casualties</h3>
        <span className="text-[8px] text-zinc-600">72h / GDELT extract</span>
      </div>

      {/* Totals */}
      <div className="grid grid-cols-4 gap-1 mb-2">
        {(["civilian", "iran", "us_coalition", "unknown"] as const).map((side) => {
          const s = sideColors[side];
          const count = totals[side] || 0;
          return (
            <div key={side} className={`${s.bg} rounded px-1.5 py-1 text-center`}>
              <div className={`text-sm font-bold font-mono ${s.text}`}>
                {count > 0 ? count.toLocaleString() : "—"}
              </div>
              <div className="text-[7px] text-zinc-600">{s.label}</div>
            </div>
          );
        })}
      </div>

      {grandTotal > 0 && (
        <div className="text-center text-[9px] text-zinc-500 mb-2">
          ~{grandTotal.toLocaleString()} total reported (deduplicated estimate)
        </div>
      )}

      {/* Reports list */}
      <div className="space-y-1 max-h-40 overflow-y-auto">
        {reports.slice(0, 15).map((r, i) => {
          const s = sideColors[r.side];
          return (
            <a
              key={i}
              href={r.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`block ${s.bg} rounded px-1.5 py-1 hover:brightness-125`}
            >
              <div className="flex items-center gap-1.5">
                <span className={`text-[10px] font-bold font-mono ${s.text}`}>{r.extractedNumber.toLocaleString()}</span>
                <span className={`text-[7px] ${s.text}`}>{s.label}</span>
                <span className="text-[7px] text-zinc-600">{r.date}</span>
              </div>
              <div className="text-[9px] text-zinc-400 line-clamp-1 mt-0.5">{r.title}</div>
            </a>
          );
        })}
      </div>

      <div className="text-[6px] text-zinc-700 mt-1.5 leading-tight">
        Numbers extracted from headlines via pattern matching. May include duplicates or unverified claims. Not authoritative.
      </div>
    </div>
  );
}
