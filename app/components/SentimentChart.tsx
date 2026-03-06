"use client";

import { useEffect, useState, useRef } from "react";

interface TonePoint {
  date: string;
  avgTone: number;
  articleCount: number;
}

interface SentimentData {
  overall: TonePoint[];
  military: TonePoint[];
  trend: "worsening" | "stable" | "improving";
}

export default function SentimentChart() {
  const [data, setData] = useState<SentimentData | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    fetch("/api/sentiment")
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !data) return;
    const overall = data.overall;
    const military = data.military;
    if (overall.length < 2 && military.length < 2) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;
    const pad = { top: 12, right: 8, bottom: 18, left: 28 };
    const plotW = w - pad.left - pad.right;
    const plotH = h - pad.top - pad.bottom;

    ctx.fillStyle = "#0a0a0a";
    ctx.fillRect(0, 0, w, h);

    // Y range: -10 to +10
    const yMin = -10, yMax = 10;
    const toY = (v: number) => pad.top + plotH - ((v - yMin) / (yMax - yMin)) * plotH;
    const toX = (i: number, len: number) => pad.left + (len > 1 ? (i / (len - 1)) * plotW : 0);

    // Grid
    ctx.strokeStyle = "#1a1a1a";
    ctx.lineWidth = 0.5;
    for (const v of [-5, 0, 5]) {
      const y = toY(v);
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(w - pad.right, y);
      ctx.stroke();
      ctx.fillStyle = "#444";
      ctx.font = "7px monospace";
      ctx.textAlign = "right";
      ctx.fillText(String(v), pad.left - 3, y + 3);
    }

    // Zero line (dashed)
    ctx.strokeStyle = "#333";
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(pad.left, toY(0));
    ctx.lineTo(w - pad.right, toY(0));
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw series
    const drawLine = (points: TonePoint[], color: string) => {
      if (points.length < 2) return;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < points.length; i++) {
        const x = toX(i, points.length);
        const y = toY(Math.max(yMin, Math.min(yMax, points[i].avgTone)));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Area fill
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = color;
      ctx.lineTo(toX(points.length - 1, points.length), toY(0));
      ctx.lineTo(toX(0, points.length), toY(0));
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    };

    drawLine(overall, "#06b6d4");
    drawLine(military, "#ef4444");

    // X-axis dates
    ctx.fillStyle = "#444";
    ctx.font = "7px monospace";
    ctx.textAlign = "center";
    const pts = overall.length > 0 ? overall : military;
    const labelCount = Math.min(pts.length, 7);
    for (let i = 0; i < labelCount; i++) {
      const idx = Math.floor((i / (labelCount - 1)) * (pts.length - 1));
      const x = toX(idx, pts.length);
      const d = pts[idx]?.date || "";
      const label = d.length >= 8 ? `${d.slice(4, 6)}/${d.slice(6, 8)}` : "";
      ctx.fillText(label, x, h - 3);
    }

    // Legend
    ctx.textAlign = "left";
    ctx.fillStyle = "#06b6d4";
    ctx.fillRect(pad.left, 2, 8, 4);
    ctx.fillStyle = "#666";
    ctx.font = "7px monospace";
    ctx.fillText("Overall", pad.left + 10, 6);
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(pad.left + 55, 2, 8, 4);
    ctx.fillStyle = "#666";
    ctx.fillText("Military", pad.left + 65, 6);
  }, [data]);

  const trendColor = data?.trend === "worsening" ? "text-red-400" : data?.trend === "improving" ? "text-green-400" : "text-zinc-500";
  const trendArrow = data?.trend === "worsening" ? "\u25BC" : data?.trend === "improving" ? "\u25B2" : "\u25CF";

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
      <div className="flex justify-between items-center mb-1">
        <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Media Sentiment</h3>
        <span className={`text-[9px] font-bold ${trendColor}`}>{trendArrow} {data?.trend?.toUpperCase() || "..."}</span>
      </div>
      {!data || (data.overall.length < 2 && data.military.length < 2) ? (
        <div className="text-[9px] text-zinc-600 h-24 flex items-center justify-center">Loading sentiment data...</div>
      ) : (
        <canvas ref={canvasRef} className="w-full h-24 rounded" />
      )}
      <div className="text-[7px] text-zinc-700 mt-1">GDELT tone analysis | 7-day window | Negative = hostile coverage</div>
    </div>
  );
}
