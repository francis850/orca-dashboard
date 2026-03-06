"use client";

import { useEffect, useState, useRef } from "react";

interface SnapshotPoint {
  time: string;
  firms: number;
  flights: number;
  tension: number;
  threat: string;
}

export default function CorrelationTimeline() {
  const [data, setData] = useState<SnapshotPoint[]>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    // Fetch snapshot history
    fetch("/api/snapshot")
      .then((r) => r.json())
      .then((d) => {
        const snapshots = d.snapshots || [];
        setData(snapshots.map((s: Record<string, unknown>) => ({
          time: String(s.timestamp || ""),
          firms: Number(s.firmsCount) || 0,
          flights: Number(s.flightCount) || 0,
          tension: Number(s.avgTension) || 0,
          threat: String(s.threatLevel || ""),
        })));
      })
      .catch(() => {});

    // Also record a new snapshot
    fetch("/api/snapshot", { method: "POST" }).catch(() => {});

    const interval = setInterval(() => {
      fetch("/api/snapshot", { method: "POST" }).catch(() => {});
      fetch("/api/snapshot")
        .then((r) => r.json())
        .then((d) => {
          const snapshots = d.snapshots || [];
          setData(snapshots.map((s: Record<string, unknown>) => ({
            time: String(s.timestamp || ""),
            firms: Number(s.firmsCount) || 0,
            flights: Number(s.flightCount) || 0,
            tension: Number(s.avgTension) || 0,
            threat: String(s.threatLevel || ""),
          })));
        })
        .catch(() => {});
    }, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  // Draw the multi-line chart
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || data.length < 2) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;
    const pad = { top: 8, right: 8, bottom: 16, left: 30 };
    const plotW = w - pad.left - pad.right;
    const plotH = h - pad.top - pad.bottom;

    // Clear
    ctx.fillStyle = "#0a0a0a";
    ctx.fillRect(0, 0, w, h);

    // Normalize each series to 0-1
    const maxFirms = Math.max(1, ...data.map((d) => d.firms));
    const maxFlights = Math.max(1, ...data.map((d) => d.flights));

    const series = [
      { values: data.map((d) => d.firms / maxFirms), color: "#f97316", label: `FIRMS (${maxFirms})` },
      { values: data.map((d) => d.flights / maxFlights), color: "#0ea5e9", label: `Flights (${maxFlights})` },
      { values: data.map((d) => d.tension / 100), color: "#ef4444", label: "Tension" },
    ];

    // Grid lines
    ctx.strokeStyle = "#1a1a1a";
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + (plotH * i) / 4;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(w - pad.right, y);
      ctx.stroke();
    }

    // Draw each series
    for (const s of series) {
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < s.values.length; i++) {
        const x = pad.left + (i / (s.values.length - 1)) * plotW;
        const y = pad.top + plotH - s.values[i] * plotH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Fill area under
      ctx.globalAlpha = 0.05;
      ctx.fillStyle = s.color;
      ctx.lineTo(pad.left + plotW, pad.top + plotH);
      ctx.lineTo(pad.left, pad.top + plotH);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Threat level color bar at bottom
    const barH = 3;
    const threatColors: Record<string, string> = {
      low: "#22c55e", moderate: "#eab308", elevated: "#f97316", high: "#ef4444", critical: "#dc2626",
    };
    for (let i = 0; i < data.length - 1; i++) {
      const x1 = pad.left + (i / (data.length - 1)) * plotW;
      const x2 = pad.left + ((i + 1) / (data.length - 1)) * plotW;
      ctx.fillStyle = threatColors[data[i].threat] || "#333";
      ctx.fillRect(x1, h - barH, x2 - x1, barH);
    }

    // Time labels
    ctx.fillStyle = "#444";
    ctx.font = "8px monospace";
    ctx.textAlign = "center";
    const labelCount = Math.min(data.length, 6);
    for (let i = 0; i < labelCount; i++) {
      const idx = Math.floor((i / (labelCount - 1)) * (data.length - 1));
      const x = pad.left + (idx / (data.length - 1)) * plotW;
      const time = data[idx].time;
      const label = time ? new Date(time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
      ctx.fillText(label, x, h - barH - 2);
    }

    // Legend
    ctx.textAlign = "left";
    let lx = pad.left;
    for (const s of series) {
      ctx.fillStyle = s.color;
      ctx.fillRect(lx, 2, 8, 4);
      ctx.fillStyle = "#666";
      ctx.font = "7px monospace";
      ctx.fillText(s.label, lx + 10, 6);
      lx += ctx.measureText(s.label).width + 18;
    }
  }, [data]);

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
      <div className="flex justify-between items-center mb-1">
        <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Correlation Timeline</h3>
        <span className="text-[8px] text-zinc-600">{data.length} snapshots</span>
      </div>
      {data.length < 2 ? (
        <div className="text-[9px] text-zinc-600 h-20 flex items-center justify-center">
          Collecting data... snapshots every 5min. {data.length}/2 minimum.
        </div>
      ) : (
        <canvas ref={canvasRef} className="w-full h-24 rounded" />
      )}
      <div className="text-[7px] text-zinc-700 mt-1">FIRMS + Flights + Tension overlaid | Bottom bar = threat level</div>
    </div>
  );
}
