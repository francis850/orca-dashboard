"use client";

import { useEffect, useState } from "react";

interface Anomaly {
  type: string;
  severity: "info" | "warning" | "critical";
  title: string;
  detail: string;
  value: number;
  threshold: number;
  timestamp: string;
}

interface Incident {
  id: string;
  lat: number;
  lng: number;
  sources: string[];
  sourceCount: number;
  confidence: "low" | "medium" | "high" | "confirmed";
  type: string;
  summary: string;
  firstSeen: string;
}

interface AnalysisData {
  overallThreat: "normal" | "elevated" | "high" | "critical";
  anomalies: Anomaly[];
  anomalyCount: number;
  incidents: Incident[];
  incidentCount: number;
  baselineSamples: number;
  error?: string;
}

const THREAT_CONFIG = {
  normal: { color: "#22c55e", label: "NORMAL", icon: "●" },
  elevated: { color: "#eab308", label: "ELEVATED", icon: "▲" },
  high: { color: "#f97316", label: "HIGH", icon: "◆" },
  critical: { color: "#ef4444", label: "CRITICAL", icon: "⬟" },
};

const SEV_CONFIG = {
  critical: { color: "#ef4444", bg: "bg-red-950/60" },
  warning: { color: "#eab308", bg: "bg-yellow-950/40" },
  info: { color: "#3b82f6", bg: "bg-blue-950/30" },
};

const CONF_CONFIG = {
  confirmed: { color: "#22c55e", label: "CONFIRMED" },
  high: { color: "#eab308", label: "HIGH" },
  medium: { color: "#f97316", label: "MED" },
  low: { color: "#6b7280", label: "LOW" },
};

export default function ThreatAnalysis() {
  const [data, setData] = useState<AnalysisData | null>(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(true);

  useEffect(() => {
    const fetchAnalysis = () => {
      fetch("/api/analysis")
        .then((r) => r.json())
        .then((d: AnalysisData) => {
          setData(d);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    };

    fetchAnalysis();
    // Re-analyze every 60 seconds
    const interval = setInterval(fetchAnalysis, 60000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-3">
        <div className="text-xs text-zinc-500 animate-pulse">Running cross-source analysis...</div>
      </div>
    );
  }

  if (!data || data.error) {
    return (
      <div className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-3">
        <div className="text-xs text-zinc-600">Analysis unavailable</div>
      </div>
    );
  }

  const threat = THREAT_CONFIG[data.overallThreat];

  return (
    <div className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-3">
      {/* Header with threat level */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between mb-2"
      >
        <div className="flex items-center gap-2">
          <span className="text-base" style={{ color: threat.color }}>{threat.icon}</span>
          <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
            Threat Analysis
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded" style={{
            color: threat.color,
            background: `${threat.color}20`,
            border: `1px solid ${threat.color}40`,
          }}>
            {threat.label}
          </span>
          <span className="text-zinc-600 text-xs">{expanded ? "▾" : "▸"}</span>
        </div>
      </button>

      {!expanded && (
        <div className="flex gap-3 text-[9px] text-zinc-600">
          <span>{data.anomalyCount} anomalies</span>
          <span>{data.incidentCount} incidents</span>
          <span>baseline: {data.baselineSamples} samples</span>
        </div>
      )}

      {expanded && (
        <>
          {/* Anomalies */}
          {data.anomalies.length > 0 && (
            <div className="mb-3">
              <div className="text-[8px] text-zinc-600 uppercase tracking-wider mb-1">
                Anomalies ({data.anomalyCount})
              </div>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {data.anomalies.map((a, i) => {
                  const sev = SEV_CONFIG[a.severity];
                  return (
                    <div key={i} className={`${sev.bg} border border-zinc-800 rounded p-1.5`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <div className="w-1.5 h-1.5 rounded-full" style={{ background: sev.color }} />
                          <span className="text-[9px] font-medium" style={{ color: sev.color }}>
                            {a.title}
                          </span>
                        </div>
                        <span className="text-[7px] text-zinc-600 uppercase">{a.severity}</span>
                      </div>
                      <div className="text-[8px] text-zinc-500 ml-3 mt-0.5">{a.detail}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {data.anomalies.length === 0 && (
            <div className="text-[9px] text-zinc-600 mb-3 py-2 text-center">
              No anomalies detected — all sources within normal parameters
            </div>
          )}

          {/* Correlated Incidents */}
          {data.incidents.length > 0 && (
            <div className="mb-2">
              <div className="text-[8px] text-zinc-600 uppercase tracking-wider mb-1">
                Correlated Incidents ({data.incidentCount})
              </div>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {data.incidents.map((inc) => {
                  const conf = CONF_CONFIG[inc.confidence];
                  return (
                    <div key={inc.id} className="bg-zinc-800/40 border border-zinc-700/50 rounded p-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] text-zinc-300 font-medium">{inc.type}</span>
                        <span className="text-[7px] px-1 py-0.5 rounded" style={{
                          color: conf.color,
                          background: `${conf.color}20`,
                        }}>
                          {conf.label}
                        </span>
                      </div>
                      <div className="text-[8px] text-zinc-500 mt-0.5">
                        {inc.sources.join(" + ")} — {inc.sourceCount} sources converge
                      </div>
                      <div className="text-[7px] text-zinc-600 font-mono mt-0.5">
                        {inc.lat.toFixed(2)}, {inc.lng.toFixed(2)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Baseline status */}
          <div className="flex items-center justify-between text-[7px] text-zinc-700 border-t border-zinc-800 pt-1.5">
            <span>Correlator: FIRMS + OpenSky + GDELT + OREF</span>
            <span>Baseline: {data.baselineSamples}/20 samples</span>
          </div>
        </>
      )}
    </div>
  );
}
