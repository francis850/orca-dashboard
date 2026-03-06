"use client";

import { useEffect, useState } from "react";

interface OilPrice {
  price: number;
  change: number;
  changePercent: number;
}

interface OilData {
  btc: OilPrice;
  brent: OilPrice;
  wti: OilPrice;
}

export default function OilPriceTicker() {
  const [data, setData] = useState<OilData | null>(null);

  useEffect(() => {
    const load = () => {
      fetch("/api/oil-price")
        .then((r) => r.json())
        .then((d) => setData(d))
        .catch(() => {});
    };
    load();
    const interval = setInterval(load, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const renderPrice = (label: string, p: OilPrice | null) => {
    if (!p || p.price === 0) return <span className="text-zinc-600 font-mono text-[10px]">{label} ---</span>;
    const up = p.change >= 0;
    return (
      <span className="font-mono text-[10px] flex items-center gap-1">
        <span className="text-zinc-500">{label}</span>
        <span className="text-white font-bold">${p.price.toFixed(2)}</span>
        <span className={up ? "text-green-400" : "text-red-400"}>
          {up ? "\u25B2" : "\u25BC"}{Math.abs(p.changePercent).toFixed(1)}%
        </span>
      </span>
    );
  };

  const renderBtc = (p: OilPrice | null) => {
    if (!p || p.price === 0) return <span className="text-zinc-600 font-mono text-[10px]">BTC ---</span>;
    const up = p.change >= 0;
    return (
      <span className="font-mono text-[10px] flex items-center gap-1">
        <span className="text-orange-400">BTC</span>
        <span className="text-white font-bold">${p.price.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
        <span className={up ? "text-green-400" : "text-red-400"}>
          {up ? "\u25B2" : "\u25BC"}{Math.abs(p.changePercent).toFixed(1)}%
        </span>
      </span>
    );
  };

  return (
    <div className="flex items-center gap-3">
      {renderBtc(data?.btc || null)}
      <span className="text-zinc-700">|</span>
      {renderPrice("BRENT", data?.brent || null)}
      <span className="text-zinc-700">|</span>
      {renderPrice("WTI", data?.wti || null)}
    </div>
  );
}
