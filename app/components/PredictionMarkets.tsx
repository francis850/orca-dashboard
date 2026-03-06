"use client";

import { useEffect, useState } from "react";

interface MarketData {
  id: string;
  question: string;
  probability: number;
  volume: number;
  lastUpdate: string;
  category: string;
  source?: "manifold" | "polymarket";
  url?: string;
}

export default function PredictionMarkets() {
  const [markets, setMarkets] = useState<MarketData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/polymarket")
      .then((r) => r.json())
      .then((d) => {
        setMarkets(d.markets || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const formatVolume = (v: number) => {
    if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
    if (v >= 1e3) return `$${(v / 1e3).toFixed(0)}K`;
    return `$${v.toFixed(0)}`;
  };

  const getProbColor = (p: number) => {
    if (p >= 75) return "text-red-400";
    if (p >= 50) return "text-orange-400";
    if (p >= 25) return "text-yellow-400";
    return "text-green-400";
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
      <div className="flex justify-between items-center mb-3">
        <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">Prediction Markets</h3>
        <span className="text-[10px] text-zinc-600">Manifold + Polymarket</span>
      </div>

      {loading ? (
        <div className="text-zinc-600 text-xs">Loading markets...</div>
      ) : markets.length === 0 ? (
        <div className="text-zinc-600 text-xs">No active Iran-related markets found</div>
      ) : (
        <div className="space-y-3">
          {markets.map((m) => (
            <a
              key={m.id}
              href={m.url || "#"}
              target="_blank"
              rel="noopener noreferrer"
              className="block border-b border-zinc-800 pb-2 last:border-0 hover:bg-zinc-800/30 rounded px-1 -mx-1"
            >
              <div className="text-xs text-zinc-300 leading-snug mb-1">{m.question}</div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className={`text-sm font-mono font-bold ${getProbColor(m.probability)}`}>
                    {m.probability}%
                  </span>
                  <div className="w-20 bg-zinc-800 rounded-full h-1.5">
                    <div
                      className="h-1.5 rounded-full bg-indigo-500 transition-all"
                      style={{ width: `${Math.min(100, m.probability)}%` }}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-zinc-600 font-mono">{formatVolume(m.volume)}</span>
                  <span className={`text-[7px] px-1 py-0.5 rounded ${m.source === "polymarket" ? "bg-purple-900/50 text-purple-400" : "bg-blue-900/50 text-blue-400"}`}>
                    {m.source === "polymarket" ? "POLY" : "MKT"}
                  </span>
                </div>
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
