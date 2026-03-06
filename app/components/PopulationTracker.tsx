"use client";

import { useEffect, useState, useRef } from "react";

interface PopData {
  currentTotal: number;
  pods: Array<{ id: string; name: string; color: string; currentCount: number }>;
  history: Array<{ year: number; count: number }>;
  peak: { count: number; year: number };
  recentEvents: Array<{ type: string; individual: string; pod: string; date: string; description: string }>;
  recoveryTarget: number;
  percentOfTarget: number;
  trend: string;
  reproductiveFemales: number;
}

export default function PopulationTracker() {
  const [data, setData] = useState<PopData | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    fetch("/api/population").then(r => r.json()).then(d => setData(d)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!data || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width = canvas.offsetWidth * 2;
    const h = canvas.height = canvas.offsetHeight * 2;
    ctx.scale(2, 2);
    const cw = w / 2, ch = h / 2;

    ctx.fillStyle = "#09090b";
    ctx.fillRect(0, 0, cw, ch);

    const history = data.history;
    const minCount = Math.min(...history.map(h => h.count)) - 5;
    const maxCount = Math.max(...history.map(h => h.count)) + 5;
    const pad = { t: 15, r: 10, b: 20, l: 30 };

    // Grid lines
    ctx.strokeStyle = "#27272a";
    ctx.lineWidth = 0.5;
    for (let c = minCount; c <= maxCount; c += 10) {
      const y = pad.t + (1 - (c - minCount) / (maxCount - minCount)) * (ch - pad.t - pad.b);
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(cw - pad.r, y);
      ctx.stroke();
      ctx.fillStyle = "#52525b";
      ctx.font = "8px monospace";
      ctx.textAlign = "right";
      ctx.fillText(String(c), pad.l - 3, y + 3);
    }

    // Recovery target line
    const targetY = pad.t + (1 - (data.recoveryTarget - minCount) / (maxCount - minCount)) * (ch - pad.t - pad.b);
    ctx.strokeStyle = "#22c55e";
    ctx.lineWidth = 0.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(pad.l, targetY);
    ctx.lineTo(cw - pad.r, targetY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#22c55e";
    ctx.font = "7px monospace";
    ctx.textAlign = "left";
    ctx.fillText("Target: 84", pad.l + 2, targetY - 3);

    // Population line
    ctx.beginPath();
    ctx.strokeStyle = "#8b5cf6";
    ctx.lineWidth = 1.5;
    history.forEach((h, i) => {
      const x = pad.l + (i / (history.length - 1)) * (cw - pad.l - pad.r);
      const y = pad.t + (1 - (h.count - minCount) / (maxCount - minCount)) * (ch - pad.t - pad.b);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Fill under line
    const lastH = history[history.length - 1];
    const lastX = pad.l + ((history.length - 1) / (history.length - 1)) * (cw - pad.l - pad.r);
    const lastY = pad.t + (1 - (lastH.count - minCount) / (maxCount - minCount)) * (ch - pad.t - pad.b);
    ctx.lineTo(lastX, ch - pad.b);
    ctx.lineTo(pad.l, ch - pad.b);
    ctx.closePath();
    ctx.fillStyle = "rgba(139, 92, 246, 0.1)";
    ctx.fill();

    // Current dot
    ctx.beginPath();
    ctx.arc(lastX, lastY, 3, 0, Math.PI * 2);
    ctx.fillStyle = "#8b5cf6";
    ctx.fill();

    // Year labels
    ctx.fillStyle = "#52525b";
    ctx.font = "7px monospace";
    ctx.textAlign = "center";
    [0, Math.floor(history.length / 2), history.length - 1].forEach(i => {
      const x = pad.l + (i / (history.length - 1)) * (cw - pad.l - pad.r);
      ctx.fillText(String(history[i].year), x, ch - 4);
    });
  }, [data]);

  if (!data) return <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-zinc-600 text-xs">Loading population data...</div>;

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">SRKW Population</h3>
        <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded ${data.trend === "increasing" ? "text-green-400 bg-green-900/30" : "text-red-400 bg-red-900/30"}`}>
          {data.trend === "increasing" ? "GROWING" : "DECLINING"}
        </span>
      </div>

      {/* Current count */}
      <div className="flex items-baseline gap-2 mb-2">
        <span className="text-3xl font-bold font-mono text-purple-400">{data.currentTotal}</span>
        <span className="text-[9px] text-zinc-600">/ {data.recoveryTarget} target ({data.percentOfTarget}%)</span>
      </div>

      {/* Pod breakdown */}
      <div className="grid grid-cols-3 gap-1 mb-2">
        {data.pods.map(p => (
          <div key={p.id} className="bg-black/30 rounded px-1.5 py-1 text-center">
            <div className="text-sm font-bold font-mono" style={{ color: p.color }}>{p.currentCount}</div>
            <div className="text-[7px] text-zinc-600">{p.name}</div>
          </div>
        ))}
      </div>

      {/* Chart */}
      <canvas ref={canvasRef} className="w-full h-20 rounded" />

      {/* Recent events */}
      <div className="mt-2 space-y-0.5">
        {data.recentEvents.slice(0, 3).map((e, i) => (
          <div key={i} className={`text-[8px] px-1.5 py-0.5 rounded ${e.type === "birth" ? "text-green-400 bg-green-900/15" : "text-red-400 bg-red-900/15"}`}>
            {e.type === "birth" ? "+" : "-"} {e.individual} ({e.pod} Pod) — {e.description.slice(0, 80)}
          </div>
        ))}
      </div>

      <div className="text-[6px] text-zinc-700 mt-1.5">Center for Whale Research census | Recovery target: 84 | {data.reproductiveFemales} reproductive females</div>
    </div>
  );
}
