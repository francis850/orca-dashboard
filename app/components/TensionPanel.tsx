"use client";

import { useEffect, useState } from "react";

interface TensionData {
  pair: string;
  score: number;
  trend: "rising" | "falling" | "stable";
  articles: number;
  lastUpdate: string;
}

export default function TensionPanel() {
  const [tensions, setTensions] = useState<TensionData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/gdelt?mode=tension")
      .then((r) => r.json())
      .then((d) => {
        setTensions(d.tensions || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const getTensionColor = (score: number) => {
    if (score >= 80) return "text-red-400";
    if (score >= 60) return "text-orange-400";
    if (score >= 40) return "text-yellow-400";
    return "text-green-400";
  };

  const getBarColor = (score: number) => {
    if (score >= 80) return "bg-red-500";
    if (score >= 60) return "bg-orange-500";
    if (score >= 40) return "bg-yellow-500";
    return "bg-green-500";
  };

  const getTrendIcon = (trend: string) => {
    if (trend === "rising") return "^";
    if (trend === "falling") return "v";
    return "-";
  };

  const getTrendColor = (trend: string) => {
    if (trend === "rising") return "text-red-400";
    if (trend === "falling") return "text-green-400";
    return "text-zinc-500";
  };

  if (loading) {
    return (
      <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
        <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider mb-3">Bilateral Tension Index</h3>
        <div className="text-zinc-600 text-xs">Loading GDELT data...</div>
      </div>
    );
  }

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
      <div className="flex justify-between items-center mb-3">
        <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">Bilateral Tension Index</h3>
        <span className="text-[10px] text-zinc-600">GDELT | 7-day tone analysis</span>
      </div>

      <div className="space-y-3">
        {tensions.map((t) => (
          <div key={t.pair}>
            <div className="flex justify-between items-center mb-1">
              <span className="text-xs text-zinc-300 font-medium">{t.pair}</span>
              <div className="flex items-center gap-2">
                <span className={`text-xs font-mono font-bold ${getTensionColor(t.score)}`}>{t.score}</span>
                <span className={`text-[10px] font-mono ${getTrendColor(t.trend)}`}>{getTrendIcon(t.trend)}</span>
              </div>
            </div>
            <div className="w-full bg-zinc-800 rounded-full h-1.5">
              <div className={`h-1.5 rounded-full ${getBarColor(t.score)} transition-all duration-500`} style={{ width: `${t.score}%` }} />
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 pt-2 border-t border-zinc-800">
        <div className="flex justify-between text-[10px] text-zinc-600">
          <span>0 = calm</span>
          <span>50 = elevated</span>
          <span>100 = critical</span>
        </div>
      </div>
    </div>
  );
}
