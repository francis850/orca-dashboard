"use client";

import { useEffect, useState } from "react";
import { strikes as confirmedStrikes } from "../data/strikes";

interface LiveStrike {
  id: string;
  date: string;
  title: string;
  source: string;
  type: string;
  severity: string;
  tone: number;
  url: string;
  isLive: true;
}

interface ConfirmedStrike {
  id: number;
  date: string;
  target: string;
  attacker: string;
  type: string;
  confidence: string;
  isLive: false;
}

type TimelineEvent = LiveStrike | ConfirmedStrike;

export default function StrikeTimeline() {
  const [liveEvents, setLiveEvents] = useState<LiveStrike[]>([]);
  const [lastUpdate, setLastUpdate] = useState("");

  useEffect(() => {
    const fetchLive = () => {
      fetch("/api/livefeed")
        .then((r) => r.json())
        .then((d) => {
          const events = (d.events || [])
            .filter((e: { type: string }) => e.type === "strike" || e.type === "military" || e.type === "breaking")
            .map((e: { id: string; timestamp: string; title: string; source: string; type: string; severity: string; tone: number; url: string }) => ({
              id: e.id,
              date: e.timestamp.slice(0, 10),
              title: e.title,
              source: e.source,
              type: e.type,
              severity: e.severity,
              tone: e.tone,
              url: e.url,
              isLive: true as const,
            }));
          setLiveEvents(events);
          setLastUpdate(new Date().toLocaleTimeString());
        })
        .catch(() => {});
    };
    fetchLive();
    const interval = setInterval(fetchLive, 2 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  // Merge confirmed + live, sorted by date descending
  const confirmed: ConfirmedStrike[] = confirmedStrikes.map((s) => ({ ...s, isLive: false as const }));
  const allEvents: TimelineEvent[] = [...confirmed, ...liveEvents];

  const byDate: Record<string, TimelineEvent[]> = {};
  for (const e of allEvents) {
    if (!byDate[e.date]) byDate[e.date] = [];
    byDate[e.date].push(e);
  }
  const dates = Object.keys(byDate).sort().reverse();

  const attackerColor: Record<string, string> = {
    "US": "bg-blue-500",
    "Israel": "bg-violet-500",
    "US/Israel": "bg-indigo-500",
    "Iran": "bg-red-500",
    "Unknown": "bg-zinc-500",
  };

  const liveTypeColor: Record<string, string> = {
    breaking: "bg-red-500",
    strike: "bg-orange-500",
    military: "bg-yellow-500",
  };

  const confBadge: Record<string, string> = {
    confirmed: "text-green-500",
    unconfirmed: "text-yellow-500",
    disputed: "text-red-500",
  };

  const totalCount = confirmed.length + liveEvents.length;

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 flex flex-col h-full">
      <div className="flex justify-between items-center mb-2">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Strike Timeline</h3>
          {liveEvents.length > 0 && (
            <span className="text-[7px] bg-red-900 text-red-400 px-1 py-0.5 rounded animate-pulse">
              {liveEvents.length} LIVE
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[8px] text-zinc-600">{totalCount} events</span>
          {lastUpdate && <span className="text-[7px] text-zinc-700">{lastUpdate}</span>}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto space-y-3 min-h-0">
        {dates.map((date) => (
          <div key={date}>
            <div className="text-[10px] text-zinc-500 font-mono mb-1.5 sticky top-0 bg-zinc-900 py-0.5">{date}</div>
            <div className="space-y-1 pl-3 border-l border-zinc-800">
              {byDate[date].map((event) => {
                if (!event.isLive) {
                  const s = event as ConfirmedStrike;
                  return (
                    <div key={`c-${s.id}`} className="relative">
                      <div className={`absolute -left-[19px] top-1.5 w-2.5 h-2.5 rounded-full ${attackerColor[s.attacker] || "bg-zinc-500"}`} />
                      <div className="text-[10px] text-zinc-300">{s.target}</div>
                      <div className="text-[8px] text-zinc-600 flex gap-1.5">
                        <span>{s.attacker}</span>
                        <span>&middot;</span>
                        <span>{s.type.replace(/_/g, " ")}</span>
                        <span>&middot;</span>
                        <span className={confBadge[s.confidence]}>{s.confidence}</span>
                      </div>
                    </div>
                  );
                }

                const l = event as LiveStrike;
                return (
                  <a
                    key={l.id}
                    href={l.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`relative block hover:bg-zinc-800/50 rounded px-1 -mx-1 ${l.severity === "critical" ? "bg-red-950/20" : ""}`}
                  >
                    <div className={`absolute -left-[19px] top-1.5 w-2.5 h-2.5 rounded-full ${liveTypeColor[l.type] || "bg-orange-500"} animate-pulse`} />
                    <div className="text-[10px] text-zinc-300 line-clamp-2">{l.title}</div>
                    <div className="text-[8px] text-zinc-600 flex gap-1.5">
                      <span className="text-orange-600">LIVE</span>
                      <span>&middot;</span>
                      <span>{l.source}</span>
                      <span>&middot;</span>
                      <span>{l.type}</span>
                      {l.tone < -3 && (
                        <>
                          <span>&middot;</span>
                          <span className="text-red-600">tone: {l.tone.toFixed(1)}</span>
                        </>
                      )}
                    </div>
                  </a>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="text-[7px] text-zinc-700 mt-1.5 flex justify-between">
        <span>{confirmed.length} confirmed + {liveEvents.length} live GDELT</span>
        <span>Refreshes 2min</span>
      </div>
    </div>
  );
}
