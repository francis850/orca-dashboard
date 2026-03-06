"use client";

import { useEffect, useState } from "react";

interface BuoyData {
  id: string;
  name: string;
  waterTemp: number;
  airTemp: number;
  windSpeed: number;
  windDir: string;
  waveHeight: number;
  visibility: string;
}

interface WeatherData {
  buoys: BuoyData[];
  summary: { avgWaterTemp: number; tempStatus: string; conditions: string };
}

export default function WeatherBuoys() {
  const [data, setData] = useState<WeatherData | null>(null);

  useEffect(() => {
    fetch("/api/weather").then(r => r.json()).then(d => setData(d)).catch(() => {});
  }, []);

  if (!data) return <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-zinc-600 text-xs">Loading weather...</div>;

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Sea Conditions</h3>
        <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded ${data.summary.conditions === "CALM" ? "text-green-400 bg-green-900/30" : data.summary.conditions === "MODERATE" ? "text-yellow-400 bg-yellow-900/30" : "text-red-400 bg-red-900/30"}`}>
          {data.summary.conditions}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1 mb-2">
        <div className="bg-black/30 rounded px-1.5 py-1 text-center">
          <div className="text-sm font-bold font-mono text-cyan-400">{data.summary.avgWaterTemp}°C</div>
          <div className="text-[6px] text-zinc-600">AVG WATER TEMP</div>
        </div>
        <div className="bg-black/30 rounded px-1.5 py-1 text-center">
          <div className={`text-sm font-bold font-mono ${data.summary.tempStatus === "COLD" ? "text-blue-400" : data.summary.tempStatus === "WARM" ? "text-orange-400" : "text-green-400"}`}>
            {data.summary.tempStatus}
          </div>
          <div className="text-[6px] text-zinc-600">TEMP STATUS</div>
        </div>
      </div>

      <div className="space-y-1">
        {data.buoys.map(b => (
          <div key={b.id} className="bg-black/30 rounded px-2 py-1">
            <div className="text-[9px] text-zinc-300 font-medium mb-0.5">{b.name}</div>
            <div className="flex gap-3 text-[7px] text-zinc-500">
              <span>Water: <span className="text-cyan-400">{b.waterTemp}°C</span></span>
              <span>Air: <span className="text-zinc-300">{b.airTemp}°C</span></span>
              <span>Wind: <span className={b.windSpeed > 15 ? "text-orange-400" : "text-zinc-300"}>{Math.round(b.windSpeed)}kt {b.windDir}</span></span>
              <span>Waves: <span className="text-zinc-300">{b.waveHeight}m</span></span>
            </div>
          </div>
        ))}
      </div>

      <div className="text-[6px] text-zinc-700 mt-1.5">NDBC buoys | Real-time NOAA data</div>
    </div>
  );
}
