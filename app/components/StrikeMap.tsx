"use client";

import { useEffect, useState, useRef } from "react";
import { strikes, militaryAssets, type Strike } from "../data/strikes";
import { escapeHtml } from "../lib/security";

interface FirmsPoint {
  latitude: number;
  longitude: number;
  brightness: number;
  acq_date: string;
  acq_time: string;
  confidence: string | number;
  frp: number;
}

interface EnrichedCluster {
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

interface AcledEvent {
  event_id: string;
  event_date: string;
  event_type: string;
  sub_event_type: string;
  actor1: string;
  country: string;
  location: string;
  latitude: number;
  longitude: number;
  fatalities: number;
}

interface FlightPoint {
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

const FLIGHT_COLORS: Record<string, string> = {
  airline: "#0ea5e9",
  military: "#f59e0b",
  private: "#a855f7",
  unknown: "#ef4444",
};

const ACLED_COLORS: Record<string, string> = {
  "Battles": "#ef4444",
  "Violence against civilians": "#f97316",
  "Explosions/Remote violence": "#eab308",
  "Strategic developments": "#3b82f6",
  "Protests": "#a855f7",
  "Riots": "#ec4899",
};

const ATTACKER_COLORS: Record<string, string> = {
  "US": "#3b82f6",
  "Israel": "#8b5cf6",
  "US/Israel": "#6366f1",
  "Iran": "#ef4444",
  "Unknown": "#6b7280",
};

const TYPE_ICONS: Record<string, string> = {
  nuclear: "N",
  missile_base: "M",
  air_base: "A",
  naval: "V",
  radar: "R",
  command: "C",
  drone_facility: "D",
  infrastructure: "I",
  other: "X",
};

export default function StrikeMap() {
  const mapRef = useRef<HTMLDivElement>(null);
  const [firmsData, setFirmsData] = useState<FirmsPoint[]>([]);
  const [enrichedClusters, setEnrichedClusters] = useState<EnrichedCluster[]>([]);
  const [acledData, setAcledData] = useState<AcledEvent[]>([]);
  const [flightData, setFlightData] = useState<FlightPoint[]>([]);
  const [selectedStrike, setSelectedStrike] = useState<Strike | null>(null);
  const [showFirms, setShowFirms] = useState(true);
  const [showStrikes, setShowStrikes] = useState(true);
  const [showAssets, setShowAssets] = useState(true);
  const [showAcled, setShowAcled] = useState(true);
  const [showFlights, setShowFlights] = useState(true);
  const [mapInstance, setMapInstance] = useState<unknown>(null);

  // Fetch FIRMS thermal data + ACLED conflict events
  useEffect(() => {
    fetch("/api/firms")
      .then((r) => r.json())
      .then((d) => setFirmsData(d.data || []))
      .catch(() => setFirmsData([]));
    fetch("/api/firms-enriched")
      .then((r) => r.json())
      .then((d) => setEnrichedClusters(d.clusters || []))
      .catch(() => setEnrichedClusters([]));
    fetch("/api/acled")
      .then((r) => r.json())
      .then((d) => setAcledData(d.events || []))
      .catch(() => setAcledData([]));
  }, []);

  // Fetch flight data + auto-refresh
  useEffect(() => {
    const fetchFlights = () => {
      fetch("/api/flights")
        .then((r) => r.json())
        .then((d) => {
          setFlightData(d.flights || []);
        })
        .catch(() => {});
    };
    fetchFlights();
    const interval = setInterval(fetchFlights, 30000);
    return () => clearInterval(interval);
  }, []);

  // Initialize Leaflet map
  useEffect(() => {
    if (!mapRef.current || mapInstance) return;

    const initMap = async () => {
      const L = (await import("leaflet")).default;
      // @ts-expect-error -- CSS import handled by bundler
      await import("leaflet/dist/leaflet.css");

      const map = L.map(mapRef.current!, {
        center: [32.5, 53.5],
        zoom: 5,
        zoomControl: true,
        attributionControl: true,
      });

      // Dark tile layer
      L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>',
        maxZoom: 19,
      }).addTo(map);

      setMapInstance(map);
    };

    initMap();
  }, [mapInstance]);

  // Render strikes on map
  useEffect(() => {
    if (!mapInstance) return;
    const L = require("leaflet");
    const map = mapInstance as L.Map;

    // Clear existing layers
    map.eachLayer((layer: L.Layer) => {
      if (!(layer instanceof L.TileLayer)) {
        map.removeLayer(layer);
      }
    });

    // Strike markers
    if (showStrikes) {
      strikes.forEach((strike) => {
        const color = ATTACKER_COLORS[strike.attacker] || "#6b7280";
        const icon = L.divIcon({
          className: "strike-marker",
          html: `<div style="
            width: 24px; height: 24px; border-radius: 50%;
            background: ${color}; border: 2px solid ${strike.confidence === 'confirmed' ? '#fff' : '#666'};
            display: flex; align-items: center; justify-content: center;
            font-size: 10px; font-weight: bold; color: white;
            box-shadow: 0 0 ${strike.confidence === 'confirmed' ? '8' : '4'}px ${color};
            cursor: pointer;
          ">${TYPE_ICONS[strike.type] || "X"}</div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        });

        const marker = L.marker([strike.lat, strike.lng], { icon }).addTo(map);
        marker.on("click", () => setSelectedStrike(strike));

        // Pulse effect for recent strikes
        const strikeDate = new Date(strike.date);
        const daysSince = (Date.now() - strikeDate.getTime()) / (1000 * 60 * 60 * 24);
        if (daysSince < 2) {
          L.circle([strike.lat, strike.lng], {
            radius: 15000,
            color,
            fillColor: color,
            fillOpacity: 0.1,
            weight: 1,
          }).addTo(map);
        }
      });
    }

    // FIRMS thermal anomalies — show enriched clusters with assessment colors
    if (showFirms) {
      const ASSESS_COLORS: Record<string, string> = {
        likely_strike: "#ef4444",
        military_activity: "#f97316",
        oil_fire: "#eab308",
        industrial: "#3b82f6",
        agricultural: "#22c55e",
        unknown: "#6b7280",
      };

      // Show enriched clusters as large assessed markers
      enrichedClusters.forEach((cluster) => {
        const color = ASSESS_COLORS[cluster.assessment] || "#6b7280";
        const size = cluster.assessment === "likely_strike" ? 18
          : cluster.assessment === "military_activity" ? 14
          : cluster.assessment === "oil_fire" ? 12
          : 6;
        const glow = cluster.assessment === "likely_strike" || cluster.assessment === "military_activity" ? 10 : 4;

        // Cluster circle
        L.circleMarker([cluster.centroid.lat, cluster.centroid.lng], {
          radius: size,
          color,
          fillColor: color,
          fillOpacity: cluster.assessmentConfidence === "high" ? 0.8 : 0.5,
          weight: 2,
        }).addTo(map);

        // Glow ring for significant clusters
        if (cluster.maxFrp > 20) {
          L.circle([cluster.centroid.lat, cluster.centroid.lng], {
            radius: Math.min(30000, 5000 + cluster.maxFrp * 200),
            color,
            fillColor: color,
            fillOpacity: 0.08,
            weight: 1,
            dashArray: cluster.assessment === "likely_strike" ? undefined : "4 4",
          }).addTo(map);
        }

        // Popup with full intel
        const siteName = cluster.nearestSite
          ? `<b style="color:${escapeHtml(color)}">${escapeHtml(cluster.nearestSite.name)}</b> (${cluster.nearestSite.distKm}km)<br/>`
          : cluster.placeName
          ? `<b>${escapeHtml(cluster.placeName)}</b><br/>`
          : "";

        const assessLabel = cluster.assessment.replace(/_/g, " ").toUpperCase();
        const tweetHtml = (cluster.newsContext || []).slice(0, 3).map((t) =>
          `<div style="border-left:2px solid #38bdf8;padding-left:6px;margin:4px 0;font-size:10px;color:#7dd3fc;">${escapeHtml(t.slice(0, 200))}</div>`
        ).join("");

        L.circleMarker([cluster.centroid.lat, cluster.centroid.lng], {
          radius: size,
          color: "transparent",
          fillColor: "transparent",
          fillOpacity: 0,
          weight: 0,
        }).addTo(map).bindPopup(
          `<div style="font-family:monospace;font-size:12px;max-width:350px;">
            ${siteName}
            <span style="color:${escapeHtml(color)};font-weight:bold">${escapeHtml(assessLabel)}</span>
            <span style="color:#888;margin-left:4px">[${escapeHtml(cluster.assessmentConfidence)}]</span><br/>
            FRP: <b>${cluster.maxFrp}</b> MW | ${cluster.hotspotCount} detections | ${cluster.avgBrightness}K<br/>
            ${tweetHtml ? `<div style="margin-top:6px;border-top:1px solid #333;padding-top:4px;"><b style="color:#38bdf8;font-size:9px;">X/TWITTER</b>${tweetHtml}</div>` : ""}
            <div style="font-size:9px;color:#555;margin-top:4px;">NASA FIRMS VIIRS + X API</div>
          </div>`,
          { maxWidth: 380 }
        );
      });

      // Also show raw FIRMS points as tiny dots for density visualization
      if (firmsData.length > 0) {
        firmsData.forEach((point) => {
          const intensity = Math.min(1, (point.frp || 5) / 80);
          L.circleMarker([point.latitude, point.longitude], {
            radius: 1.5 + intensity * 2,
            color: `rgba(255, ${Math.round(165 - intensity * 165)}, 0, 0.4)`,
            fillColor: `rgba(255, ${Math.round(165 - intensity * 165)}, 0, 0.3)`,
            fillOpacity: 0.3,
            weight: 0.5,
          }).addTo(map);
        });
      }
    }

    // ACLED conflict events
    if (showAcled && acledData.length > 0) {
      acledData.forEach((event) => {
        if (!event.latitude || !event.longitude) return;
        const color = ACLED_COLORS[event.event_type] || "#6b7280";
        const size = event.fatalities > 10 ? 7 : event.fatalities > 0 ? 5 : 3;
        L.circleMarker([event.latitude, event.longitude], {
          radius: size,
          color,
          fillColor: color,
          fillOpacity: 0.5,
          weight: 1,
        }).addTo(map).bindPopup(
          `<div style="font-family:monospace;font-size:12px;">
            <b>${escapeHtml(event.event_type)}</b><br/>
            ${escapeHtml(event.sub_event_type)}<br/>
            Actor: ${escapeHtml(event.actor1)}<br/>
            Location: ${escapeHtml(event.location)}, ${escapeHtml(event.country)}<br/>
            Date: ${escapeHtml(event.event_date)}<br/>
            ${event.fatalities > 0 ? `<span style="color:#ef4444">Fatalities: ${event.fatalities}</span><br/>` : ""}
            Source: ACLED
          </div>`
        );
      });
    }

    // Flight tracks
    if (showFlights && flightData.length > 0) {
      flightData.forEach((f) => {
        if (!f.latitude || !f.longitude) return;
        const color = FLIGHT_COLORS[f.category] || "#6b7280";
        const size = f.category === "military" || f.category === "unknown" ? 16 : 12;
        const icon = L.divIcon({
          className: "flight-marker",
          html: `<div style="
            width: ${size}px; height: ${size}px;
            display: flex; align-items: center; justify-content: center;
            font-size: ${size}px; color: ${color};
            transform: rotate(${Math.round(f.heading || 0)}deg);
            filter: drop-shadow(0 0 ${f.category === "military" ? "4" : "2"}px ${color});
            opacity: ${f.category === "airline" ? "0.6" : "1"};
          ">&#9650;</div>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });

        const catLabel = f.category === "airline" ? (f.airline || "Airline")
          : f.category === "military" ? "MILITARY"
          : f.category === "private" ? "Private/Charter"
          : "UNKNOWN";
        const catColor = FLIGHT_COLORS[f.category];

        L.marker([f.latitude, f.longitude], { icon }).addTo(map).bindPopup(
          `<div style="font-family:monospace;font-size:12px;">
            <b>${escapeHtml(f.callsign || f.icao24)}</b>
            <span style="color:${catColor};margin-left:4px">[${escapeHtml(catLabel)}]</span><br/>
            Country: ${escapeHtml(f.origin_country)}<br/>
            Alt: FL${Math.round(f.altitude / 30.48 / 100)} (${Math.round(f.altitude)}m)<br/>
            Speed: ${Math.round(f.velocity * 1.944)} kts<br/>
            Heading: ${Math.round(f.heading)}&deg;<br/>
            Source: OpenSky Network
          </div>`
        );
      });
    }

    // Military assets
    if (showAssets) {
      militaryAssets.forEach((asset) => {
        const color = asset.status === "damaged" ? "#ef4444" : asset.status === "restricted" ? "#f59e0b" : "#22c55e";
        const icon = L.divIcon({
          className: "asset-marker",
          html: `<div style="
            width: 18px; height: 18px;
            background: ${color}; border: 1px solid #fff;
            transform: rotate(45deg);
            box-shadow: 0 0 6px ${color};
          "></div>`,
          iconSize: [18, 18],
          iconAnchor: [9, 9],
        });

        L.marker([asset.lat, asset.lng], { icon }).addTo(map).bindPopup(
          `<div style="font-family:monospace;font-size:12px;">
            <b>${escapeHtml(asset.name)}</b><br/>
            Type: ${escapeHtml(asset.type)}<br/>
            Nation: ${escapeHtml(asset.nation)}<br/>
            Status: <span style="color:${escapeHtml(color)}">${escapeHtml(asset.status.toUpperCase())}</span>
          </div>`
        );
      });
    }
  }, [mapInstance, firmsData, enrichedClusters, acledData, flightData, showFirms, showStrikes, showAssets, showAcled, showFlights]);

  return (
    <div className="relative w-full h-full">
      <div ref={mapRef} className="w-full h-full" />

      {/* Layer controls */}
      <div className="absolute top-3 right-3 z-[1000] bg-zinc-900/90 border border-zinc-700 rounded-lg p-3 space-y-2 text-xs">
        <div className="text-zinc-400 font-semibold uppercase tracking-wider mb-1">Layers</div>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={showStrikes} onChange={(e) => setShowStrikes(e.target.checked)} className="accent-indigo-500" />
          <span className="text-zinc-300">Strikes ({strikes.length})</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={showFirms} onChange={(e) => setShowFirms(e.target.checked)} className="accent-orange-500" />
          <span className="text-zinc-300">Thermal ({enrichedClusters.length} clusters / {firmsData.length})</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={showFlights} onChange={(e) => setShowFlights(e.target.checked)} className="accent-cyan-500" />
          <span className="text-zinc-300">Flights ({flightData.length})</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={showAcled} onChange={(e) => setShowAcled(e.target.checked)} className="accent-yellow-500" />
          <span className="text-zinc-300">ACLED Events ({acledData.length})</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={showAssets} onChange={(e) => setShowAssets(e.target.checked)} className="accent-green-500" />
          <span className="text-zinc-300">Military Assets ({militaryAssets.length})</span>
        </label>

        {/* Legend */}
        <div className="border-t border-zinc-700 pt-2 mt-2 space-y-1">
          <div className="text-zinc-500 uppercase tracking-wider" style={{ fontSize: 9 }}>Attacker</div>
          {Object.entries(ATTACKER_COLORS).map(([name, color]) => (
            <div key={name} className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />
              <span className="text-zinc-400">{name}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Strike detail panel */}
      {selectedStrike && (
        <div className="absolute bottom-3 left-3 z-[1000] bg-zinc-900/95 border border-zinc-700 rounded-lg p-4 max-w-sm">
          <div className="flex justify-between items-start">
            <div>
              <div className="text-sm font-bold text-white">{selectedStrike.target}</div>
              <div className="text-xs text-zinc-400 mt-0.5">{selectedStrike.date}</div>
            </div>
            <button onClick={() => setSelectedStrike(null)} className="text-zinc-500 hover:text-white text-lg leading-none">&times;</button>
          </div>
          <div className="mt-2 space-y-1 text-xs">
            <div className="flex gap-2">
              <span className="text-zinc-500">Attacker:</span>
              <span style={{ color: ATTACKER_COLORS[selectedStrike.attacker] }}>{selectedStrike.attacker}</span>
            </div>
            <div className="flex gap-2">
              <span className="text-zinc-500">Type:</span>
              <span className="text-zinc-300">{selectedStrike.type.replace(/_/g, " ")}</span>
            </div>
            <div className="flex gap-2">
              <span className="text-zinc-500">Confidence:</span>
              <span className={selectedStrike.confidence === "confirmed" ? "text-green-400" : selectedStrike.confidence === "disputed" ? "text-red-400" : "text-yellow-400"}>
                {selectedStrike.confidence.toUpperCase()}
              </span>
            </div>
            <div className="flex gap-2">
              <span className="text-zinc-500">Coords:</span>
              <span className="text-zinc-300 font-mono">{selectedStrike.lat.toFixed(4)}, {selectedStrike.lng.toFixed(4)}</span>
            </div>
            {selectedStrike.source && (
              <div className="flex gap-2">
                <span className="text-zinc-500">Source:</span>
                <span className="text-zinc-300">{selectedStrike.source}</span>
              </div>
            )}
            <p className="text-zinc-400 mt-1 leading-relaxed">{selectedStrike.description}</p>
          </div>
        </div>
      )}
    </div>
  );
}
