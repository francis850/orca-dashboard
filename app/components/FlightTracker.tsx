"use client";

import { useEffect, useState } from "react";

interface Flight {
  icao24: string;
  callsign: string;
  origin_country: string;
  latitude: number;
  longitude: number;
  altitude: number;
  velocity: number;
  heading: number;
  category: "military" | "airline" | "private" | "unknown";
  airline: string;
}

interface AirlineCount {
  name: string;
  count: number;
}

interface CountryCount {
  country: string;
  count: number;
}

interface FlightResponse {
  flights: Flight[];
  totalCount: number;
  counts: { airline: number; military: number; private: number; unknown: number };
  topAirlines: AirlineCount[];
  topCountries: CountryCount[];
  altitudeBreakdown: { highAlt: number; midAlt: number; lowAlt: number; ground: number };
  error?: string;
}

const CAT_COLORS = {
  airline: "#0ea5e9",
  military: "#f59e0b",
  private: "#a855f7",
  unknown: "#ef4444",
};

export default function FlightTracker() {
  const [data, setData] = useState<FlightResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState("");
  const [tab, setTab] = useState<"summary" | "airlines" | "notable">("summary");

  useEffect(() => {
    const fetchFlights = () => {
      fetch("/api/flights")
        .then((r) => r.json())
        .then((d: FlightResponse) => {
          setData(d);
          setLoading(false);
          setLastUpdate(new Date().toLocaleTimeString());
        })
        .catch(() => setLoading(false));
    };

    fetchFlights();
    const interval = setInterval(fetchFlights, 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-3">
        <div className="text-xs text-zinc-500 animate-pulse">Loading flight data...</div>
      </div>
    );
  }

  if (!data || data.error) {
    return (
      <div className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-3">
        <div className="text-xs text-zinc-400 font-semibold uppercase tracking-wider mb-1">ADS-B Flights</div>
        <div className="text-xs text-zinc-600">{data?.error || "Unavailable"}</div>
      </div>
    );
  }

  const { counts, altitudeBreakdown: alt } = data;
  const milAndUnknown = data.flights.filter((f) => f.category === "military" || f.category === "unknown");
  const privateFlights = data.flights.filter((f) => f.category === "private");

  return (
    <div className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
          ADS-B Flights
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-pulse" />
          <span className="text-[9px] text-zinc-600">30s</span>
        </div>
      </div>

      {/* Category breakdown bar */}
      <div className="mb-2">
        <div className="flex gap-0.5 h-3 rounded overflow-hidden">
          {counts.airline > 0 && (
            <div className="relative group" style={{ width: `${(counts.airline / data.totalCount) * 100}%`, background: CAT_COLORS.airline }}>
              <span className="absolute inset-0 flex items-center justify-center text-[7px] text-white font-bold">{counts.airline}</span>
            </div>
          )}
          {counts.private > 0 && (
            <div className="relative group" style={{ width: `${(counts.private / data.totalCount) * 100}%`, background: CAT_COLORS.private }}>
              <span className="absolute inset-0 flex items-center justify-center text-[7px] text-white font-bold">{counts.private}</span>
            </div>
          )}
          {counts.military > 0 && (
            <div className="relative group" style={{ width: `${(counts.military / data.totalCount) * 100}%`, background: CAT_COLORS.military }}>
              <span className="absolute inset-0 flex items-center justify-center text-[7px] text-white font-bold">{counts.military}</span>
            </div>
          )}
          {counts.unknown > 0 && (
            <div className="relative group" style={{ width: `${(counts.unknown / data.totalCount) * 100}%`, background: CAT_COLORS.unknown }}>
              <span className="absolute inset-0 flex items-center justify-center text-[7px] text-white font-bold">{counts.unknown}</span>
            </div>
          )}
        </div>
        <div className="flex gap-2 mt-1 flex-wrap">
          <span className="flex items-center gap-1 text-[8px] text-zinc-500">
            <span className="w-1.5 h-1.5 rounded-sm" style={{ background: CAT_COLORS.airline }} /> Airline
          </span>
          <span className="flex items-center gap-1 text-[8px] text-zinc-500">
            <span className="w-1.5 h-1.5 rounded-sm" style={{ background: CAT_COLORS.private }} /> Private
          </span>
          <span className="flex items-center gap-1 text-[8px] text-zinc-500">
            <span className="w-1.5 h-1.5 rounded-sm" style={{ background: CAT_COLORS.military }} /> Military
          </span>
          <span className="flex items-center gap-1 text-[8px] text-zinc-500">
            <span className="w-1.5 h-1.5 rounded-sm" style={{ background: CAT_COLORS.unknown }} /> Unknown
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-2 border-b border-zinc-800 pb-1">
        {(["summary", "airlines", "notable"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`text-[9px] px-1.5 py-0.5 rounded ${tab === t ? "bg-zinc-700 text-white" : "text-zinc-600 hover:text-zinc-400"}`}
          >
            {t === "summary" ? "Overview" : t === "airlines" ? "Airlines" : "Mil/Private"}
          </button>
        ))}
      </div>

      <div className="max-h-36 overflow-y-auto">
        {tab === "summary" && (
          <div className="space-y-2">
            {/* Altitude */}
            <div>
              <div className="text-[8px] text-zinc-600 uppercase tracking-wider mb-1">Altitude</div>
              <div className="flex gap-0.5 h-2 rounded overflow-hidden">
                {alt.highAlt > 0 && <div className="bg-cyan-600" style={{ width: `${(alt.highAlt / data.totalCount) * 100}%` }} />}
                {alt.midAlt > 0 && <div className="bg-cyan-800" style={{ width: `${(alt.midAlt / data.totalCount) * 100}%` }} />}
                {alt.lowAlt > 0 && <div className="bg-amber-700" style={{ width: `${(alt.lowAlt / data.totalCount) * 100}%` }} />}
                {alt.ground > 0 && <div className="bg-zinc-700" style={{ width: `${(alt.ground / data.totalCount) * 100}%` }} />}
              </div>
              <div className="flex justify-between text-[7px] text-zinc-600 mt-0.5">
                <span>Hi {alt.highAlt}</span><span>Mid {alt.midAlt}</span><span>Low {alt.lowAlt}</span><span>Gnd {alt.ground}</span>
              </div>
            </div>
            {/* Top countries */}
            <div>
              <div className="text-[8px] text-zinc-600 uppercase tracking-wider mb-1">By Nation</div>
              {data.topCountries.slice(0, 6).map((c) => (
                <div key={c.country} className="flex items-center justify-between mb-0.5">
                  <span className="text-[9px] text-zinc-400 truncate flex-1">{c.country}</span>
                  <span className="text-[9px] text-zinc-500 font-mono w-6 text-right">{c.count}</span>
                  <div className="w-12 h-1 bg-zinc-800 rounded-full ml-1">
                    <div className="h-1 bg-cyan-700 rounded-full" style={{ width: `${(c.count / data.totalCount) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "airlines" && (
          <div className="space-y-0.5">
            {data.topAirlines.length === 0 ? (
              <div className="text-[9px] text-zinc-600 text-center py-2">No airline flights detected</div>
            ) : (
              data.topAirlines.map((a) => (
                <div key={a.name} className="flex items-center justify-between bg-zinc-800/30 rounded px-1.5 py-1">
                  <span className="text-[9px] text-cyan-400">{a.name}</span>
                  <span className="text-[9px] text-zinc-500 font-mono">{a.count} flight{a.count > 1 ? "s" : ""}</span>
                </div>
              ))
            )}
          </div>
        )}

        {tab === "notable" && (
          <div className="space-y-0.5">
            {milAndUnknown.length === 0 && privateFlights.length === 0 ? (
              <div className="text-[9px] text-zinc-600 text-center py-2">No notable aircraft</div>
            ) : (
              <>
                {milAndUnknown.slice(0, 8).map((f) => (
                  <div key={f.icao24} className="flex items-center justify-between bg-zinc-800/30 rounded px-1.5 py-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full" style={{ background: CAT_COLORS[f.category] }} />
                      <span className="text-[9px] font-mono" style={{ color: CAT_COLORS[f.category] }}>
                        {f.callsign || f.icao24}
                      </span>
                    </div>
                    <span className="text-[8px] text-zinc-600">{f.origin_country}</span>
                    <span className="text-[8px] text-zinc-600">FL{Math.round(f.altitude / 30.48 / 100)}</span>
                  </div>
                ))}
                {privateFlights.length > 0 && (
                  <>
                    <div className="text-[8px] text-purple-600 uppercase tracking-wider mt-1 mb-0.5">Private/Charter</div>
                    {privateFlights.slice(0, 5).map((f) => (
                      <div key={f.icao24} className="flex items-center justify-between bg-zinc-800/30 rounded px-1.5 py-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full" style={{ background: CAT_COLORS.private }} />
                          <span className="text-[9px] font-mono text-purple-400">{f.callsign || f.icao24}</span>
                        </div>
                        <span className="text-[8px] text-zinc-600">{f.origin_country}</span>
                        <span className="text-[8px] text-zinc-600">FL{Math.round(f.altitude / 30.48 / 100)}</span>
                      </div>
                    ))}
                  </>
                )}
              </>
            )}
          </div>
        )}
      </div>

      <div className="text-[8px] text-zinc-700 mt-2 flex justify-between border-t border-zinc-800 pt-1">
        <span>OpenSky | {data.totalCount} aircraft</span>
        <span>{lastUpdate}</span>
      </div>
    </div>
  );
}
