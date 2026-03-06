"use client";

import { useEffect, useState } from "react";

interface CurrencyData {
  symbol: string;
  name: string;
  price: number;
  dayChange: number;
  weekChange: number;
  stressLevel: string;
}

interface CurrencyStressData {
  currencies: CurrencyData[];
  overallStress: string;
  signals: string[];
}

const STRESS_COLORS: Record<string, string> = {
  crisis: "text-red-400", high: "text-orange-400", elevated: "text-yellow-400", normal: "text-green-400",
};

function changeColor(v: number): string {
  // For currencies: positive = weakening (bad), negative = strengthening (good)
  if (v > 3) return "text-red-400";
  if (v > 1) return "text-orange-400";
  if (v < -1) return "text-green-400";
  return "text-zinc-400";
}

export default function CurrencyStress() {
  const [data, setData] = useState<CurrencyStressData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = () => {
      fetch("/api/currency-stress")
        .then((r) => r.json())
        .then((d) => { setData(d); setLoading(false); })
        .catch(() => setLoading(false));
    };
    load();
    const interval = setInterval(load, 10 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  if (loading) return <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-zinc-600 text-xs">Loading currencies...</div>;
  if (!data) return null;

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Currency Stress</h3>
        <span className={`text-[8px] font-bold ${STRESS_COLORS[data.overallStress] || "text-zinc-500"}`}>{data.overallStress.toUpperCase()}</span>
      </div>

      {data.signals.length > 0 && (
        <div className="space-y-0.5 mb-2">
          {data.signals.slice(0, 3).map((s, i) => (
            <div key={i} className="text-[8px] text-amber-400 bg-amber-900/15 rounded px-1.5 py-0.5">{s}</div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-0.5">
        {data.currencies.map((c) => (
          <div key={c.symbol} className="bg-zinc-800/50 rounded px-1.5 py-1">
            <div className="flex items-center justify-between">
              <span className="text-[8px] text-zinc-400 font-mono">{c.symbol}</span>
              <span className={`text-[6px] font-bold ${STRESS_COLORS[c.stressLevel] || "text-zinc-500"}`}>
                {c.stressLevel === "normal" ? "" : c.stressLevel.toUpperCase()}
              </span>
            </div>
            <div className="flex items-center justify-between mt-0.5">
              <span className="text-[9px] text-white font-mono">{c.price < 1 ? c.price.toFixed(4) : c.price < 100 ? c.price.toFixed(2) : c.price.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
              <div className="text-right">
                <span className={`text-[7px] font-mono ${changeColor(c.weekChange)}`}>
                  w:{c.weekChange > 0 ? "+" : ""}{c.weekChange}%
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="text-[6px] text-zinc-700 mt-1.5">USD pairs | + = weakening | Rial collapse = regime stress signal</div>
    </div>
  );
}
