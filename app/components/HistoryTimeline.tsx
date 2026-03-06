"use client";

import { useEffect, useState, useCallback } from "react";

interface Snapshot {
  timestamp: string;
  tensions: Record<string, number>;
  flightCount: number;
  milFlightCount: number;
  firmsCount: number;
  orefActive: boolean;
  threatLevel: string;
  anomalyCount: number;
}

export default function HistoryTimeline() {
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [recording, setRecording] = useState(false);

  const fetchHistory = useCallback(() => {
    fetch("/api/snapshot")
      .then((r) => r.json())
      .then((d) => setSnapshots(d.snapshots || []))
      .catch(() => {});
  }, []);

  const recordSnapshot = useCallback(() => {
    setRecording(true);
    fetch("/api/snapshot?action=record")
      .then((r) => r.json())
      .then(() => {
        fetchHistory();
        setRecording(false);
      })
      .catch(() => setRecording(false));
  }, [fetchHistory]);

  useEffect(() => {
    fetchHistory();
    // Auto-record every 5 minutes
    recordSnapshot();
    const interval = setInterval(recordSnapshot, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [fetchHistory, recordSnapshot]);

  const threatColor = (level: string) => {
    switch (level) {
      case "critical": return "#ef4444";
      case "high": return "#f97316";
      case "elevated": return "#eab308";
      default: return "#22c55e";
    }
  };

  // Sparkline data for flights over time
  const flightValues = snapshots.map((s) => s.flightCount);
  const maxFlight = Math.max(1, ...flightValues);

  return (
    <div className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
          History
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[8px] text-zinc-600">{snapshots.length} snapshots</span>
          <button
            onClick={recordSnapshot}
            disabled={recording}
            className="text-[8px] text-cyan-600 hover:text-cyan-400 disabled:text-zinc-700"
          >
            {recording ? "..." : "Record"}
          </button>
        </div>
      </div>

      {snapshots.length === 0 ? (
        <div className="text-[9px] text-zinc-600 text-center py-2">
          Collecting data — snapshots auto-record every 5 min
        </div>
      ) : (
        <>
          {/* Threat level timeline */}
          <div className="mb-2">
            <div className="text-[7px] text-zinc-600 uppercase mb-0.5">Threat Level</div>
            <div className="flex gap-px h-3">
              {snapshots.slice(-60).map((s, i) => (
                <div
                  key={i}
                  className="flex-1 rounded-sm min-w-[2px]"
                  style={{ background: threatColor(s.threatLevel) }}
                  title={`${new Date(s.timestamp).toLocaleTimeString()} — ${s.threatLevel}`}
                />
              ))}
            </div>
          </div>

          {/* Flight count sparkline */}
          <div className="mb-2">
            <div className="text-[7px] text-zinc-600 uppercase mb-0.5">
              Aircraft Tracked
              {flightValues.length > 0 && (
                <span className="text-zinc-500 ml-1">
                  (now: {flightValues[flightValues.length - 1]})
                </span>
              )}
            </div>
            <div className="flex items-end gap-px h-6">
              {snapshots.slice(-60).map((s, i) => (
                <div
                  key={i}
                  className="flex-1 bg-cyan-700 rounded-t-sm min-w-[2px]"
                  style={{ height: `${(s.flightCount / maxFlight) * 100}%` }}
                  title={`${new Date(s.timestamp).toLocaleTimeString()} — ${s.flightCount} aircraft`}
                />
              ))}
            </div>
          </div>

          {/* FIRMS sparkline */}
          <div className="mb-2">
            <div className="text-[7px] text-zinc-600 uppercase mb-0.5">
              FIRMS Hotspots
            </div>
            <div className="flex items-end gap-px h-4">
              {snapshots.slice(-60).map((s, i) => {
                const max = Math.max(1, ...snapshots.map((x) => x.firmsCount));
                return (
                  <div
                    key={i}
                    className="flex-1 bg-orange-700 rounded-t-sm min-w-[2px]"
                    style={{ height: `${(s.firmsCount / max) * 100}%` }}
                    title={`${new Date(s.timestamp).toLocaleTimeString()} — ${s.firmsCount} hotspots`}
                  />
                );
              })}
            </div>
          </div>

          {/* Recent entries table */}
          <div className="max-h-20 overflow-y-auto">
            {snapshots.slice(-5).reverse().map((s, i) => (
              <div key={i} className="flex items-center justify-between text-[8px] py-0.5 border-b border-zinc-800/50">
                <span className="text-zinc-600 font-mono">
                  {new Date(s.timestamp).toLocaleTimeString()}
                </span>
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: threatColor(s.threatLevel) }} />
                <span className="text-zinc-500">{s.flightCount}ac</span>
                <span className="text-zinc-500">{s.milFlightCount}mil</span>
                <span className="text-zinc-500">{s.firmsCount}th</span>
                <span className="text-zinc-500">{s.anomalyCount}an</span>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="text-[7px] text-zinc-700 mt-1.5">
        Auto-records every 5 min | Resets on deploy
      </div>
    </div>
  );
}
