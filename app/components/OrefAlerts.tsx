"use client";

import { useEffect, useState, useRef } from "react";

interface OrefAlert {
  id: string;
  title: string;
  threat: string;
  areas: string[];
  timestamp: string;
}

interface OrefData {
  alerts: OrefAlert[];
  active: boolean;
}

export default function OrefAlerts() {
  const [data, setData] = useState<OrefData>({ alerts: [], active: false });
  const [lastCheck, setLastCheck] = useState<string>("");
  const [muted, setMuted] = useState(false);
  const prevActive = useRef(false);

  const playAlertSound = () => {
    try {
      const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = 880;
      osc.type = "square";
      gain.gain.value = 0.3;
      osc.start();
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
      osc.stop(ctx.currentTime + 0.5);
    } catch { /* audio not available */ }
  };

  useEffect(() => {
    const fetchAlerts = () => {
      fetch("/api/oref")
        .then((r) => r.json())
        .then((d) => {
          const isActive = d.active || false;
          setData({ alerts: d.alerts || [], active: isActive });
          setLastCheck(new Date().toLocaleTimeString());
          if (isActive && !prevActive.current && !muted) playAlertSound();
          prevActive.current = isActive;
        })
        .catch(() => {});
    };

    fetchAlerts();
    // Poll every 10 seconds (OREF updates every 2s, we check less aggressively)
    const interval = setInterval(fetchAlerts, 10000);
    return () => clearInterval(interval);
  }, [muted]);

  if (!data.active) {
    return (
      <div className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-xs text-zinc-400 font-mono uppercase tracking-wider">OREF Status</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-zinc-600">No active alerts</span>
            <button onClick={() => setMuted(!muted)} className="text-[10px] text-zinc-600 hover:text-zinc-400">{muted ? "\uD83D\uDD07" : "\uD83D\uDD0A"}</button>
          </div>
        </div>
        {lastCheck && (
          <div className="text-[10px] text-zinc-700 mt-1">Last check: {lastCheck}</div>
        )}
      </div>
    );
  }

  return (
    <div className="bg-red-950/80 border border-red-800 rounded-lg p-3 animate-pulse">
      <div className="flex items-center gap-2 mb-2">
        <div className="w-3 h-3 rounded-full bg-red-500 animate-ping" />
        <span className="text-sm font-bold text-red-400 uppercase tracking-wider">ACTIVE ALERTS</span>
        <span className="text-xs text-red-300 ml-auto">{data.alerts.length} alert(s)</span>
      </div>
      <div className="space-y-2 max-h-40 overflow-y-auto">
        {data.alerts.map((alert) => (
          <div key={alert.id} className="bg-red-900/50 rounded p-2">
            <div className="text-xs font-bold text-red-300">{alert.threat}</div>
            <div className="text-xs text-red-200 mt-0.5">{alert.title}</div>
            {alert.areas.length > 0 && (
              <div className="text-[10px] text-red-400 mt-1">
                Areas: {alert.areas.join(", ")}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="text-[10px] text-red-600 mt-2">Source: Israel Home Front Command (OREF)</div>
    </div>
  );
}
