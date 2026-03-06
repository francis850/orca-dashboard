"use client";

import { useEffect, useState } from "react";

interface TickerData {
  symbol: string;
  name: string;
  sector: string;
  price: number;
  dayChange: number;
  weekChange: number;
  nearHigh: boolean;
}

interface WarEconData {
  tickers: TickerData[];
  sectors: Record<string, { dayAvg: number; weekAvg: number }>;
  signals: string[];
}

const SECTOR_LABELS: Record<string, { label: string; color: string }> = {
  defense: { label: "DEFENSE", color: "text-orange-400" },
  energy: { label: "ENERGY", color: "text-yellow-400" },
  risk: { label: "RISK/MACRO", color: "text-red-400" },
  airlines: { label: "AIRLINES", color: "text-cyan-400" },
  market: { label: "BROAD MKT", color: "text-zinc-400" },
};

function changeColor(v: number): string {
  if (v > 3) return "text-green-400";
  if (v > 0) return "text-green-500/80";
  if (v > -3) return "text-red-400/80";
  return "text-red-400";
}

function changeBg(v: number): string {
  if (v > 5) return "bg-green-900/40";
  if (v > 2) return "bg-green-900/20";
  if (v < -5) return "bg-red-900/40";
  if (v < -2) return "bg-red-900/20";
  return "bg-zinc-800/30";
}

export default function WarEconomy() {
  const [data, setData] = useState<WarEconData | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"heatmap" | "signals">("heatmap");

  useEffect(() => {
    const load = () => {
      fetch("/api/war-economy")
        .then((r) => r.json())
        .then((d) => { setData(d); setLoading(false); })
        .catch(() => setLoading(false));
    };
    load();
    const interval = setInterval(load, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  if (loading) return <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-zinc-600 text-xs">Loading war economy...</div>;
  if (!data) return null;

  const sectorOrder = ["defense", "energy", "risk", "airlines", "market"];

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">War Economy</h3>
        <div className="flex gap-1">
          <button onClick={() => setView("heatmap")} className={`text-[7px] px-1.5 py-0.5 rounded ${view === "heatmap" ? "bg-zinc-700 text-white" : "text-zinc-600"}`}>Map</button>
          <button onClick={() => setView("signals")} className={`text-[7px] px-1.5 py-0.5 rounded ${view === "signals" ? "bg-zinc-700 text-white" : "text-zinc-600"}`}>Signals</button>
        </div>
      </div>

      {view === "signals" && data.signals.length > 0 && (
        <div className="space-y-1 mb-2">
          {data.signals.map((s, i) => (
            <div key={i} className="text-[8px] text-amber-400 bg-amber-900/20 rounded px-1.5 py-1">
              {"\u26A0"} {s}
            </div>
          ))}
        </div>
      )}

      {view === "signals" && data.signals.length === 0 && (
        <div className="text-[9px] text-zinc-600 mb-2">No divergence signals detected</div>
      )}

      {view === "heatmap" && (
        <div className="space-y-1.5 max-h-64 overflow-y-auto">
          {sectorOrder.map((sector) => {
            const sectorTickers = data.tickers.filter((t) => t.sector === sector);
            if (sectorTickers.length === 0) return null;
            const sc = SECTOR_LABELS[sector] || { label: sector, color: "text-zinc-400" };
            const sectorData = data.sectors[sector];
            return (
              <div key={sector}>
                <div className="flex items-center justify-between mb-0.5">
                  <span className={`text-[7px] font-bold ${sc.color}`}>{sc.label}</span>
                  {sectorData && (
                    <span className={`text-[7px] font-mono ${changeColor(sectorData.dayAvg)}`}>
                      d:{sectorData.dayAvg > 0 ? "+" : ""}{sectorData.dayAvg}% w:{sectorData.weekAvg > 0 ? "+" : ""}{sectorData.weekAvg}%
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-0.5">
                  {sectorTickers.map((t) => (
                    <div key={t.symbol} className={`${changeBg(t.dayChange)} rounded px-1.5 py-1`}>
                      <div className="flex items-center justify-between">
                        <span className="text-[8px] text-zinc-400 font-mono">{t.symbol}</span>
                        {t.nearHigh && <span className="text-[6px] text-yellow-500">52wH</span>}
                      </div>
                      <div className="flex items-center justify-between mt-0.5">
                        <span className="text-[9px] text-white font-bold font-mono">
                          {t.symbol === "^VIX" ? t.price.toFixed(1) : `$${t.price >= 1000 ? t.price.toLocaleString(undefined, { maximumFractionDigits: 0 }) : t.price.toFixed(2)}`}
                        </span>
                        <div className="text-right">
                          <span className={`text-[8px] font-mono ${changeColor(t.dayChange)}`}>
                            {t.dayChange > 0 ? "+" : ""}{t.dayChange.toFixed(1)}%
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="text-[6px] text-zinc-700 mt-1.5">Yahoo Finance | 5min refresh | Defense vs market divergence = positioning signal</div>
    </div>
  );
}
