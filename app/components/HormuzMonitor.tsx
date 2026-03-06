"use client";

import { useEffect, useState } from "react";

interface HormuzData {
  threatLevel: "normal" | "elevated" | "high" | "critical";
  articleCount: number;
  avgTone: number;
  recentHeadlines: { title: string; url: string; tone: number }[];
  oilMentions: number;
  militaryMentions: number;
  period: string;
  error?: string;
}

const THREAT_CONFIG = {
  normal: { color: "#22c55e", bg: "bg-green-950/50", border: "border-green-900", label: "NORMAL" },
  elevated: { color: "#eab308", bg: "bg-yellow-950/50", border: "border-yellow-900", label: "ELEVATED" },
  high: { color: "#f97316", bg: "bg-orange-950/50", border: "border-orange-900", label: "HIGH" },
  critical: { color: "#ef4444", bg: "bg-red-950/50", border: "border-red-900", label: "CRITICAL" },
};

export default function HormuzMonitor() {
  const [data, setData] = useState<HormuzData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/hormuz")
      .then((r) => r.json())
      .then((d: HormuzData) => {
        setData(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-3">
        <div className="text-xs text-zinc-500 animate-pulse">Monitoring Strait of Hormuz...</div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-3">
        <div className="text-xs text-zinc-600">Hormuz monitor unavailable</div>
      </div>
    );
  }

  const cfg = THREAT_CONFIG[data.threatLevel];

  return (
    <div className={`${cfg.bg} border ${cfg.border} rounded-lg p-3`}>
      <div className="flex items-center justify-between mb-2">
        <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
          Strait of Hormuz
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: cfg.color }} />
          <span className="text-[9px] font-bold" style={{ color: cfg.color }}>{cfg.label}</span>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-3 gap-1.5 mb-2">
        <div className="bg-black/30 rounded p-1.5 text-center">
          <div className="text-sm font-bold text-white">{data.articleCount}</div>
          <div className="text-[7px] text-zinc-500 uppercase">Articles</div>
        </div>
        <div className="bg-black/30 rounded p-1.5 text-center">
          <div className="text-sm font-bold text-amber-400">{data.militaryMentions}</div>
          <div className="text-[7px] text-zinc-500 uppercase">Mil Refs</div>
        </div>
        <div className="bg-black/30 rounded p-1.5 text-center">
          <div className="text-sm font-bold text-cyan-400">{data.oilMentions}</div>
          <div className="text-[7px] text-zinc-500 uppercase">Oil Refs</div>
        </div>
      </div>

      {/* Tone indicator */}
      <div className="mb-2">
        <div className="flex items-center justify-between text-[8px] text-zinc-600 mb-0.5">
          <span>Media Tone</span>
          <span className={data.avgTone < -2 ? "text-red-400" : data.avgTone < 0 ? "text-amber-400" : "text-green-400"}>
            {data.avgTone > 0 ? "+" : ""}{data.avgTone}
          </span>
        </div>
        <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all"
            style={{
              width: `${Math.min(100, Math.max(5, 50 + data.avgTone * -10))}%`,
              background: data.avgTone < -2 ? "#ef4444" : data.avgTone < 0 ? "#eab308" : "#22c55e",
            }}
          />
        </div>
        <div className="flex justify-between text-[7px] text-zinc-700 mt-0.5">
          <span>Positive</span><span>Negative</span>
        </div>
      </div>

      {/* Headlines */}
      {data.recentHeadlines.length > 0 && (
        <div>
          <div className="text-[8px] text-zinc-600 uppercase tracking-wider mb-1">Recent Headlines</div>
          <div className="space-y-0.5 max-h-24 overflow-y-auto">
            {data.recentHeadlines.slice(0, 5).map((h, i) => (
              <a
                key={i}
                href={h.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-[9px] text-zinc-400 hover:text-white transition-colors truncate"
              >
                <span className="inline-block w-1.5 h-1.5 rounded-full mr-1 align-middle"
                  style={{ background: h.tone < -2 ? "#ef4444" : h.tone < 0 ? "#eab308" : "#22c55e" }}
                />
                {h.title}
              </a>
            ))}
          </div>
        </div>
      )}

      <div className="text-[7px] text-zinc-700 mt-2">
        GDELT | {data.period}
      </div>
    </div>
  );
}
