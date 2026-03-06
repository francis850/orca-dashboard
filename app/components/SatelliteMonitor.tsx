"use client";

import { useEffect, useState } from "react";

interface SiteStats {
  site: string;
  coords: { lat: number; lng: number };
  passCount: number;
  lastPassDate: string | null;
  lastPassDaysAgo: number | null;
  avgRevisitDays: number | null;
}

interface SarPass {
  name: string;
  date: string;
  site: string;
  sizeMB: number;
  type: string;
  daysAgo: number;
}

interface SatResponse {
  passes: SarPass[];
  siteStats: SiteStats[];
  totalPasses: number;
  period: string;
  error?: string;
}

function urgencyColor(daysAgo: number | null): string {
  if (daysAgo === null) return "#6b7280";
  if (daysAgo <= 2) return "#22c55e";  // Fresh imagery
  if (daysAgo <= 5) return "#eab308";  // Getting stale
  return "#ef4444";                      // Outdated
}

export default function SatelliteMonitor() {
  const [data, setData] = useState<SatResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [showPasses, setShowPasses] = useState(false);

  useEffect(() => {
    fetch("/api/satellite")
      .then((r) => r.json())
      .then((d: SatResponse) => {
        setData(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-3">
        <div className="text-xs text-zinc-500 animate-pulse">Querying Sentinel-1 SAR catalog...</div>
      </div>
    );
  }

  if (!data || data.error) {
    return (
      <div className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-3">
        <div className="text-xs text-zinc-400 font-semibold uppercase tracking-wider mb-1">SAR Monitor</div>
        <div className="text-xs text-zinc-600">{data?.error || "Unavailable"}</div>
      </div>
    );
  }

  return (
    <div className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
          Sentinel-1 SAR
        </div>
        <div className="text-[9px] text-zinc-600">{data.period} | {data.totalPasses} passes</div>
      </div>

      {/* Site grid */}
      <div className="space-y-1 mb-2">
        {data.siteStats.map((site) => (
          <div key={site.site} className="bg-zinc-800/40 rounded p-1.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 flex-1 min-w-0">
                <div
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ background: urgencyColor(site.lastPassDaysAgo) }}
                />
                <span className="text-[9px] text-zinc-300 truncate">{site.site}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {site.lastPassDaysAgo !== null && (
                  <span className="text-[8px] font-mono" style={{ color: urgencyColor(site.lastPassDaysAgo) }}>
                    {site.lastPassDaysAgo === 0 ? "TODAY" : `${site.lastPassDaysAgo}d ago`}
                  </span>
                )}
                <span className="text-[8px] text-zinc-600">{site.passCount}x</span>
              </div>
            </div>
            {site.avgRevisitDays !== null && (
              <div className="text-[7px] text-zinc-600 ml-3.5">
                Avg revisit: {site.avgRevisitDays}d
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex gap-3 text-[7px] text-zinc-600 mb-2">
        <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-green-500" /> &lt;2d</span>
        <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-yellow-500" /> 2-5d</span>
        <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-red-500" /> &gt;5d</span>
      </div>

      {/* Toggle raw passes */}
      <button
        onClick={() => setShowPasses(!showPasses)}
        className="text-[8px] text-zinc-500 hover:text-zinc-300 transition-colors"
      >
        {showPasses ? "Hide" : "Show"} recent passes ({data.passes.length})
      </button>

      {showPasses && (
        <div className="mt-1 space-y-0.5 max-h-32 overflow-y-auto">
          {data.passes.slice(0, 20).map((pass, i) => (
            <div key={i} className="flex items-center justify-between text-[8px] bg-zinc-800/30 rounded px-1.5 py-0.5">
              <span className="text-zinc-500">{pass.site}</span>
              <span className="text-zinc-600">{pass.type}</span>
              <span className="text-zinc-600">{pass.sizeMB}MB</span>
              <span className="text-zinc-400 font-mono">
                {new Date(pass.date).toLocaleDateString()}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="text-[7px] text-zinc-700 mt-2">
        Copernicus Data Space | Sentinel-1 GRD+SLC
      </div>
    </div>
  );
}
