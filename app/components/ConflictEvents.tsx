"use client";

import { useEffect, useState } from "react";

interface AcledEvent {
  event_id: string;
  event_date: string;
  event_type: string;
  sub_event_type: string;
  actor1: string;
  actor2: string;
  country: string;
  location: string;
  fatalities: number;
  latitude: number;
  longitude: number;
}

const EVENT_COLORS: Record<string, string> = {
  "Battles": "#ef4444",
  "Violence against civilians": "#f97316",
  "Explosions/Remote violence": "#eab308",
  "Strategic developments": "#3b82f6",
  "Protests": "#a855f7",
  "Riots": "#ec4899",
};

const COUNTRY_FLAGS: Record<string, string> = {
  "Iran": "IR",
  "Iraq": "IQ",
  "Syria": "SY",
  "Turkey": "TR",
  "Israel": "IL",
  "Lebanon": "LB",
  "Yemen": "YE",
};

export default function ConflictEvents() {
  const [events, setEvents] = useState<AcledEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCountry, setFilterCountry] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");

  useEffect(() => {
    fetch("/api/acled")
      .then((r) => r.json())
      .then((d) => {
        setEvents(d.events || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const filtered = events.filter((e) => {
    if (filterCountry !== "all" && e.country !== filterCountry) return false;
    if (filterType !== "all" && e.event_type !== filterType) return false;
    return true;
  });

  const countries = [...new Set(events.map((e) => e.country))].sort();
  const types = [...new Set(events.map((e) => e.event_type))].sort();
  const totalFatalities = filtered.reduce((sum, e) => sum + e.fatalities, 0);

  if (loading) {
    return (
      <div className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-4">
        <div className="text-xs text-zinc-500 animate-pulse">Loading ACLED conflict data...</div>
      </div>
    );
  }

  return (
    <div className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-3 flex flex-col h-full">
      <div className="flex items-center justify-between mb-2">
        <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
          Conflict Events (30d)
        </div>
        <div className="text-[10px] text-zinc-600">ACLED</div>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-3 gap-2 mb-2">
        <div className="bg-zinc-800/50 rounded p-1.5 text-center">
          <div className="text-sm font-bold text-white">{filtered.length}</div>
          <div className="text-[9px] text-zinc-500 uppercase">Events</div>
        </div>
        <div className="bg-zinc-800/50 rounded p-1.5 text-center">
          <div className="text-sm font-bold text-red-400">{totalFatalities}</div>
          <div className="text-[9px] text-zinc-500 uppercase">Fatalities</div>
        </div>
        <div className="bg-zinc-800/50 rounded p-1.5 text-center">
          <div className="text-sm font-bold text-amber-400">{countries.length}</div>
          <div className="text-[9px] text-zinc-500 uppercase">Countries</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-1.5 mb-2">
        <select
          value={filterCountry}
          onChange={(e) => setFilterCountry(e.target.value)}
          className="bg-zinc-800 text-zinc-300 text-[10px] rounded px-1.5 py-0.5 border border-zinc-700 flex-1"
        >
          <option value="all">All Countries</option>
          {countries.map((c) => (
            <option key={c} value={c}>{COUNTRY_FLAGS[c] || ""} {c}</option>
          ))}
        </select>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="bg-zinc-800 text-zinc-300 text-[10px] rounded px-1.5 py-0.5 border border-zinc-700 flex-1"
        >
          <option value="all">All Types</option>
          {types.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>

      {/* Event list */}
      <div className="flex-1 overflow-y-auto space-y-1 min-h-0 max-h-64">
        {filtered.length === 0 ? (
          <div className="text-xs text-zinc-600 text-center py-4">No events match filters</div>
        ) : (
          filtered.slice(0, 50).map((event) => (
            <div key={event.event_id} className="bg-zinc-800/40 rounded p-2 hover:bg-zinc-800/60 transition-colors">
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <div
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ background: EVENT_COLORS[event.event_type] || "#6b7280" }}
                    />
                    <span className="text-[10px] font-medium text-zinc-300 truncate">
                      {event.sub_event_type || event.event_type}
                    </span>
                  </div>
                  <div className="text-[10px] text-zinc-500 mt-0.5 truncate">
                    {event.actor1}{event.actor2 ? ` vs ${event.actor2}` : ""}
                  </div>
                </div>
                <div className="text-right shrink-0 ml-2">
                  <div className="text-[9px] text-zinc-600">{event.event_date}</div>
                  {event.fatalities > 0 && (
                    <div className="text-[9px] text-red-500 font-bold">{event.fatalities} killed</div>
                  )}
                </div>
              </div>
              <div className="text-[9px] text-zinc-600 mt-0.5">
                {event.location}, {event.country}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Type legend */}
      <div className="border-t border-zinc-800 pt-2 mt-2 flex flex-wrap gap-x-3 gap-y-0.5">
        {Object.entries(EVENT_COLORS).map(([type, color]) => (
          <div key={type} className="flex items-center gap-1">
            <div className="w-1.5 h-1.5 rounded-full" style={{ background: color }} />
            <span className="text-[8px] text-zinc-600">{type}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
