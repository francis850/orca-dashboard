"use client";

import { threats } from "../data/pods";

const SEV_COLORS: Record<string, { text: string; bar: string }> = {
  critical: { text: "text-red-400", bar: "bg-red-500" },
  high: { text: "text-orange-400", bar: "bg-orange-500" },
  moderate: { text: "text-yellow-400", bar: "bg-yellow-500" },
  low: { text: "text-green-400", bar: "bg-green-500" },
};

export default function ThreatMatrix() {
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
      <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">Threat Assessment</h3>

      <div className="space-y-1.5">
        {threats.map((t, i) => {
          const style = SEV_COLORS[t.severity] || SEV_COLORS.moderate;
          const width = t.severity === "critical" ? 95 : t.severity === "high" ? 75 : t.severity === "moderate" ? 50 : 25;
          return (
            <div key={i}>
              <div className="flex items-center justify-between mb-0.5">
                <span className="text-[9px] text-zinc-300">{t.name}</span>
                <span className={`text-[7px] font-bold ${style.text}`}>{t.severity.toUpperCase()}</span>
              </div>
              <div className="h-1 bg-zinc-800 rounded-full overflow-hidden">
                <div className={`h-full rounded-full ${style.bar}`} style={{ width: `${width}%` }} />
              </div>
              <div className="text-[7px] text-zinc-600 mt-0.5">{t.description}</div>
            </div>
          );
        })}
      </div>

      <div className="text-[6px] text-zinc-700 mt-2">NOAA Recovery Plan | Center for Whale Research | ESA-listed Endangered</div>
    </div>
  );
}
