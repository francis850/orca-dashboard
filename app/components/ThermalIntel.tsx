"use client";

import { useEffect, useState } from "react";

interface ClusterData {
  id: string;
  centroid: { lat: number; lng: number };
  hotspotCount: number;
  maxFrp: number;
  avgBrightness: number;
  nearestSite: { name: string; type: string; country: string; distKm: number } | null;
  assessment: string;
  assessmentConfidence: string;
  placeName: string;
  newsContext: string[];
}

interface Stats {
  total: number;
  likelyStrikes: number;
  militaryActivity: number;
  oilFires: number;
  industrial: number;
  agricultural: number;
  unknown: number;
  highConfidence: number;
}

const assessColors: Record<string, { bg: string; text: string; label: string }> = {
  likely_strike: { bg: "bg-red-900/50", text: "text-red-400", label: "LIKELY STRIKE" },
  military_activity: { bg: "bg-orange-900/40", text: "text-orange-400", label: "MILITARY" },
  oil_fire: { bg: "bg-yellow-900/40", text: "text-yellow-400", label: "OIL/ENERGY" },
  industrial: { bg: "bg-blue-900/30", text: "text-blue-400", label: "INDUSTRIAL" },
  agricultural: { bg: "bg-green-900/20", text: "text-green-600", label: "AGRICULTURAL" },
  unknown: { bg: "bg-zinc-800/30", text: "text-zinc-500", label: "UNCLASSIFIED" },
};

const typeIcons: Record<string, string> = {
  nuclear: "☢",
  military: "⚔",
  oil: "🛢",
  infrastructure: "🏗",
};

export default function ThermalIntel() {
  const [clusters, setClusters] = useState<ClusterData[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");

  useEffect(() => {
    const fetchData = () => {
      fetch("/api/firms-enriched")
        .then((r) => r.json())
        .then((d) => {
          setClusters(d.clusters || []);
          setStats(d.stats || null);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    };
    fetchData();
    const interval = setInterval(fetchData, 15 * 60 * 1000); // 15 min
    return () => clearInterval(interval);
  }, []);

  const filtered = filter === "all" ? clusters
    : filter === "critical" ? clusters.filter((c) => c.assessment === "likely_strike" || c.assessment === "military_activity")
    : clusters.filter((c) => c.assessment === filter);

  if (loading) return <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-zinc-600 text-xs">Loading thermal intel...</div>;

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 flex flex-col h-full">
      <div className="flex justify-between items-center mb-2">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Thermal Intel</h3>
          <span className="text-[7px] bg-orange-900/50 text-orange-400 px-1 py-0.5 rounded">NASA FIRMS</span>
        </div>
        <span className="text-[8px] text-zinc-600">{stats?.total || 0} detections / 48h</span>
      </div>

      {/* Stats bar */}
      {stats && (
        <div className="flex gap-1.5 text-[7px] mb-2 flex-wrap">
          {stats.likelyStrikes > 0 && <span className="text-red-400 bg-red-900/30 px-1 rounded">{stats.likelyStrikes} strikes</span>}
          {stats.militaryActivity > 0 && <span className="text-orange-400 bg-orange-900/30 px-1 rounded">{stats.militaryActivity} military</span>}
          {stats.oilFires > 0 && <span className="text-yellow-400 bg-yellow-900/30 px-1 rounded">{stats.oilFires} oil</span>}
          <span className="text-zinc-500">{stats.highConfidence} high-conf</span>
          <span className="text-zinc-600">{stats.industrial + stats.agricultural + stats.unknown} other</span>
        </div>
      )}

      {/* Filter buttons */}
      <div className="flex gap-1 mb-2">
        {[
          { key: "all", label: "All" },
          { key: "critical", label: "Critical" },
          { key: "oil_fire", label: "Oil" },
        ].map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`text-[8px] px-1.5 py-0.5 rounded ${filter === f.key ? "bg-zinc-700 text-zinc-200" : "text-zinc-600 hover:text-zinc-400"}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Cluster list */}
      <div className="flex-1 overflow-y-auto min-h-0 space-y-1">
        {filtered.slice(0, 25).map((c) => {
          const a = assessColors[c.assessment] || assessColors.unknown;
          const siteIcon = c.nearestSite ? (typeIcons[c.nearestSite.type] || "") : "";
          return (
            <div key={c.id} className={`rounded px-2 py-1.5 ${a.bg}`}>
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[7px] font-bold ${a.text}`}>{a.label}</span>
                    {c.assessmentConfidence === "high" && <span className="text-[6px] text-white bg-red-600 px-0.5 rounded">HIGH</span>}
                    <span className="text-[7px] text-zinc-600">{c.hotspotCount} pts</span>
                  </div>
                  {c.nearestSite ? (
                    <div className="text-[10px] text-zinc-300 mt-0.5">
                      {siteIcon} {c.nearestSite.name}
                      <span className="text-zinc-600 ml-1">({c.nearestSite.distKm}km)</span>
                    </div>
                  ) : c.placeName ? (
                    <div className="text-[10px] text-zinc-400 mt-0.5">{c.placeName}</div>
                  ) : (
                    <div className="text-[10px] text-zinc-600 mt-0.5 font-mono">{c.centroid.lat}, {c.centroid.lng}</div>
                  )}
                  {/* X/Twitter social context */}
                  {c.newsContext && c.newsContext.length > 0 && (
                    <div className="mt-1 space-y-0.5">
                      {c.newsContext.slice(0, 2).map((tweet, ti) => (
                        <div key={ti} className="text-[8px] text-sky-300/80 leading-tight line-clamp-2 pl-1 border-l border-sky-800/50">
                          {tweet}
                        </div>
                      ))}
                    </div>
                  )}
                  {/* Quick search links */}
                  <div className="flex gap-1.5 mt-0.5">
                    <a
                      href={`https://x.com/search?q=${encodeURIComponent((c.nearestSite?.name || c.placeName || `${c.centroid.lat},${c.centroid.lng}`) + " fire OR explosion OR strike OR attack")}&f=live`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[7px] text-sky-600 hover:text-sky-400"
                    >
                      Search X
                    </a>
                    <a
                      href={`https://www.google.com/maps/@${c.centroid.lat},${c.centroid.lng},12z`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[7px] text-zinc-600 hover:text-zinc-400"
                    >
                      Map
                    </a>
                    <a
                      href={`https://news.google.com/search?q=${encodeURIComponent((c.nearestSite?.name || c.placeName || "Iran") + " fire explosion strike")}&hl=en`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[7px] text-zinc-600 hover:text-zinc-400"
                    >
                      News
                    </a>
                  </div>
                </div>
                <div className="text-right shrink-0 ml-2">
                  <div className="text-[10px] font-mono text-orange-400">{c.maxFrp} MW</div>
                  <div className="text-[7px] text-zinc-600">{c.avgBrightness}K</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="text-[7px] text-zinc-700 mt-1.5 flex justify-between">
        <span>{clusters.length} clusters from {stats?.total || 0} hotspots</span>
        <span>Refreshes 15min</span>
      </div>
    </div>
  );
}
