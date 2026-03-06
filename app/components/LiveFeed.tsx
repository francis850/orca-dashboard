"use client";

import { useEffect, useState, useRef } from "react";

interface LiveEvent {
  id: string;
  timestamp: string;
  type: "strike" | "military" | "diplomatic" | "nuclear" | "humanitarian" | "shipping" | "thermal" | "alert" | "breaking";
  source: string;
  title: string;
  url: string;
  tone: number;
  severity: "info" | "warning" | "critical";
}

const TYPE_CONFIG: Record<string, { color: string; label: string; icon: string }> = {
  breaking: { color: "#ef4444", label: "BREAKING", icon: "!" },
  strike: { color: "#f97316", label: "STRIKE", icon: "S" },
  military: { color: "#f59e0b", label: "MIL", icon: "M" },
  nuclear: { color: "#a855f7", label: "NUC", icon: "N" },
  diplomatic: { color: "#3b82f6", label: "DIP", icon: "D" },
  shipping: { color: "#06b6d4", label: "SHIP", icon: "H" },
  humanitarian: { color: "#ec4899", label: "HUM", icon: "U" },
  thermal: { color: "#ff6600", label: "THERM", icon: "T" },
  alert: { color: "#ef4444", label: "ALERT", icon: "!" },
};

function timeAgo(ts: string): string {
  const diff = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default function LiveFeed() {
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [breakingCount, setBreakingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [newCount, setNewCount] = useState(0);
  const prevCountRef = useRef(0);

  useEffect(() => {
    const fetchFeed = () => {
      fetch("/api/livefeed")
        .then((r) => r.json())
        .then((d) => {
          const newEvents = d.events || [];
          // Detect new events since last fetch
          if (prevCountRef.current > 0 && newEvents.length > prevCountRef.current) {
            setNewCount(newEvents.length - prevCountRef.current);
            setTimeout(() => setNewCount(0), 5000);
          }
          prevCountRef.current = newEvents.length;
          setEvents(newEvents);
          setBreakingCount(d.breakingCount || 0);
          setLoading(false);
          setLastUpdate(new Date().toLocaleTimeString());
        })
        .catch(() => setLoading(false));
    };

    fetchFeed();
    // Refresh every 2 minutes
    const interval = setInterval(fetchFeed, 2 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const filtered = filterType === "all"
    ? events
    : events.filter((e) => e.type === filterType);

  const types = [...new Set(events.map((e) => e.type))];

  if (loading) {
    return (
      <div className="flex flex-col h-full bg-zinc-950 rounded-lg border border-zinc-800 p-3">
        <div className="text-xs text-zinc-500 animate-pulse">Connecting to live feed...</div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-zinc-950 rounded-lg border border-zinc-800">
      {/* Header */}
      <div className="p-2 border-b border-zinc-800 shrink-0">
        <div className="flex items-center justify-between mb-1.5">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
            <span className="text-xs font-bold text-white uppercase tracking-wider">Live Feed</span>
            {newCount > 0 && (
              <span className="text-[8px] bg-red-600 text-white px-1.5 py-0.5 rounded-full animate-bounce">
                +{newCount} new
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {breakingCount > 0 && (
              <span className="text-[8px] bg-red-900 text-red-300 px-1.5 py-0.5 rounded font-bold animate-pulse">
                {breakingCount} BREAKING
              </span>
            )}
            <span className="text-[8px] text-zinc-600">{lastUpdate}</span>
          </div>
        </div>

        {/* Type filters */}
        <div className="flex gap-1 flex-wrap">
          <button
            onClick={() => setFilterType("all")}
            className={`text-[7px] px-1.5 py-0.5 rounded ${filterType === "all" ? "bg-zinc-700 text-white" : "text-zinc-600 hover:text-zinc-400"}`}
          >
            ALL ({events.length})
          </button>
          {types.map((t) => {
            const cfg = TYPE_CONFIG[t] || TYPE_CONFIG.strike;
            const count = events.filter((e) => e.type === t).length;
            return (
              <button
                key={t}
                onClick={() => setFilterType(t)}
                className="text-[7px] px-1.5 py-0.5 rounded transition-colors"
                style={{
                  color: filterType === t ? "white" : cfg.color,
                  background: filterType === t ? `${cfg.color}40` : "transparent",
                }}
              >
                {cfg.label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Event stream */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {filtered.length === 0 ? (
          <div className="text-[9px] text-zinc-600 text-center py-8">No events match filter</div>
        ) : (
          filtered.map((event) => {
            const cfg = TYPE_CONFIG[event.type] || TYPE_CONFIG.strike;
            return (
              <a
                key={event.id}
                href={event.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`block px-2 py-1.5 border-b border-zinc-900 hover:bg-zinc-900/50 transition-colors ${
                  event.severity === "critical" ? "bg-red-950/20" : ""
                }`}
              >
                <div className="flex items-start gap-1.5">
                  {/* Type badge */}
                  <div
                    className="shrink-0 w-5 h-5 rounded flex items-center justify-center text-[8px] font-bold mt-0.5"
                    style={{ background: `${cfg.color}30`, color: cfg.color }}
                  >
                    {cfg.icon}
                  </div>

                  <div className="flex-1 min-w-0">
                    {/* Title */}
                    <div className="text-[10px] text-zinc-300 leading-tight line-clamp-2">
                      {event.title}
                    </div>
                    {/* Meta */}
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[8px] text-zinc-600">{event.source}</span>
                      <span className="text-[8px] text-zinc-700">{timeAgo(event.timestamp)}</span>
                      {event.tone < -3 && (
                        <span className="text-[7px] text-red-600">tone: {event.tone.toFixed(1)}</span>
                      )}
                    </div>
                  </div>
                </div>
              </a>
            );
          })
        )}
      </div>

      {/* Footer */}
      <div className="px-2 py-1 border-t border-zinc-800 text-[7px] text-zinc-700 flex justify-between shrink-0">
        <span>GDELT 24h | {events.length} events | {[...new Set(events.map((e) => e.source))].length} sources</span>
        <span>Refreshes 2min</span>
      </div>
    </div>
  );
}
