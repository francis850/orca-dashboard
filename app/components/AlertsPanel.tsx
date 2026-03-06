"use client";

import { useEffect, useState } from "react";

interface Alert {
  id: string;
  rule: string;
  severity: "info" | "warning" | "critical";
  message: string;
  triggeredAt: string;
}

const SEVERITY_STYLES: Record<string, { icon: string; color: string; bg: string; border: string }> = {
  critical: { icon: "\u26A0", color: "text-red-400", bg: "bg-red-900/30", border: "border-red-800/50" },
  warning: { icon: "\u26A0", color: "text-yellow-400", bg: "bg-yellow-900/20", border: "border-yellow-800/50" },
  info: { icon: "\u2139", color: "text-blue-400", bg: "bg-blue-900/20", border: "border-blue-800/50" },
};

export default function AlertsPanel() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [highest, setHighest] = useState("info");

  useEffect(() => {
    const load = () => {
      fetch("/api/alerts")
        .then((r) => r.json())
        .then((d) => { setAlerts(d.alerts || []); setHighest(d.highestSeverity || "info"); })
        .catch(() => {});
    };
    load();
    const interval = setInterval(load, 30 * 1000);
    return () => clearInterval(interval);
  }, []);

  const borderColor = highest === "critical" ? "border-red-800" : highest === "warning" ? "border-yellow-800" : "border-zinc-800";

  return (
    <div className={`bg-zinc-900 border ${borderColor} rounded-lg p-3`}>
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Alert Engine</h3>
        {alerts.length > 0 ? (
          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${highest === "critical" ? "bg-red-900/50 text-red-400 animate-pulse" : highest === "warning" ? "bg-yellow-900/50 text-yellow-400" : "bg-zinc-800 text-zinc-500"}`}>
            {alerts.length} ACTIVE
          </span>
        ) : (
          <span className="text-[8px] text-zinc-600">All clear</span>
        )}
      </div>
      <div className="space-y-1 max-h-48 overflow-y-auto">
        {alerts.length === 0 && <div className="text-[9px] text-zinc-600">No alerts triggered</div>}
        {alerts.map((a) => {
          const style = SEVERITY_STYLES[a.severity] || SEVERITY_STYLES.info;
          const isConvergence = a.id === "convergence";
          return (
            <div key={a.id} className={`${style.bg} border ${style.border} rounded px-2 py-1.5 ${isConvergence ? "ring-1 ring-red-500/30" : ""}`}>
              <div className="flex items-center gap-1.5">
                <span className={`text-xs ${style.color}`}>{style.icon}</span>
                <span className={`text-[9px] font-bold ${style.color}`}>{a.rule}</span>
              </div>
              <div className="text-[9px] text-zinc-400 mt-0.5">{a.message}</div>
            </div>
          );
        })}
      </div>
      <div className="text-[6px] text-zinc-700 mt-1.5">Evaluates 7 rules across all sources | 30s refresh</div>
    </div>
  );
}
