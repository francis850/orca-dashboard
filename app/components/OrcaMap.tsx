"use client";

import { useEffect, useState, useRef } from "react";
import { criticalHabitat } from "../data/pods";
import { escapeHtml } from "../lib/security";

interface Sighting {
  id: string;
  species: string;
  pod?: string;
  count: number;
  lat: number;
  lng: number;
  location: string;
  date: string;
  source: string;
  description: string;
  direction?: string;
  behavior?: string;
}

interface HydrophoneStation {
  id: string;
  name: string;
  lat: number;
  lng: number;
  status: string;
  lastDetection: string | null;
  detectionType: string | null;
  noiseLevel: number;
}

interface BuoyData {
  id: string;
  name: string;
  lat: number;
  lng: number;
  waterTemp: number;
  windSpeed: number;
}

interface WaterStation {
  name: string;
  lat: number;
  lng: number;
  dissolvedOxygen: number;
  status: string;
}

const POD_COLORS: Record<string, string> = { J: "#3b82f6", K: "#22c55e", L: "#f59e0b" };
const SPECIES_COLORS: Record<string, string> = { orca: "#8b5cf6", humpback: "#06b6d4", gray: "#6b7280" };

export default function OrcaMap() {
  const mapRef = useRef<HTMLDivElement>(null);
  const [sightings, setSightings] = useState<Sighting[]>([]);
  const [hydrophones, setHydrophones] = useState<HydrophoneStation[]>([]);
  const [buoys, setBuoys] = useState<BuoyData[]>([]);
  const [waterStations, setWaterStations] = useState<WaterStation[]>([]);
  const [showSightings, setShowSightings] = useState(true);
  const [showHabitat, setShowHabitat] = useState(true);
  const [showHydrophones, setShowHydrophones] = useState(true);
  const [showBuoys, setShowBuoys] = useState(false);
  const [showWater, setShowWater] = useState(false);
  const [mapInstance, setMapInstance] = useState<unknown>(null);

  useEffect(() => {
    fetch("/api/sightings").then(r => r.json()).then(d => setSightings(d.sightings || [])).catch(() => {});
    fetch("/api/hydrophone").then(r => r.json()).then(d => setHydrophones(d.stations || [])).catch(() => {});
    fetch("/api/weather").then(r => r.json()).then(d => setBuoys(d.buoys || [])).catch(() => {});
    fetch("/api/water-quality").then(r => r.json()).then(d => setWaterStations(d.stations || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (!mapRef.current || mapInstance) return;
    const initMap = async () => {
      const L = (await import("leaflet")).default;
      // @ts-expect-error -- CSS import
      await import("leaflet/dist/leaflet.css");
      const map = L.map(mapRef.current!, { center: [48.4, -123.0], zoom: 8, zoomControl: true, attributionControl: true });
      L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>',
        maxZoom: 19,
      }).addTo(map);
      setMapInstance(map);
    };
    initMap();
  }, [mapInstance]);

  useEffect(() => {
    if (!mapInstance) return;
    const L = require("leaflet");
    const map = mapInstance as L.Map;

    map.eachLayer((layer: L.Layer) => {
      if (!(layer instanceof L.TileLayer)) map.removeLayer(layer);
    });

    // Critical habitat zones
    if (showHabitat) {
      criticalHabitat.forEach(zone => {
        const color = zone.type === "core" ? "#3b82f6" : zone.type === "foraging" ? "#22c55e" : zone.type === "transit" ? "#f59e0b" : "#a855f7";
        L.circle([zone.lat, zone.lng], {
          radius: zone.radiusKm * 1000,
          color,
          fillColor: color,
          fillOpacity: 0.08,
          weight: 1,
          dashArray: zone.type === "core" ? undefined : "5 5",
        }).addTo(map).bindPopup(
          `<div style="font-family:monospace;font-size:12px;">
            <b style="color:${escapeHtml(color)}">${escapeHtml(zone.name)}</b><br/>
            Type: ${escapeHtml(zone.type)}<br/>
            <p style="color:#aaa;font-size:11px;margin-top:4px;">${escapeHtml(zone.description)}</p>
          </div>`
        );
      });
    }

    // Sighting markers
    if (showSightings) {
      sightings.forEach(s => {
        if (!s.lat || !s.lng) return;
        const color = s.pod ? (POD_COLORS[s.pod] || "#8b5cf6") : (SPECIES_COLORS[s.species] || "#8b5cf6");
        const label = s.pod ? s.pod : s.species.charAt(0).toUpperCase();
        const size = s.count > 10 ? 28 : s.count > 5 ? 22 : 18;

        const icon = L.divIcon({
          className: "sighting-marker",
          html: `<div style="
            width: ${size}px; height: ${size}px; border-radius: 50%;
            background: ${color}; border: 2px solid #fff;
            display: flex; align-items: center; justify-content: center;
            font-size: ${size > 22 ? 12 : 10}px; font-weight: bold; color: white;
            box-shadow: 0 0 10px ${color};
            cursor: pointer;
          ">${label}</div>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });

        const hoursAgo = Math.round((Date.now() - new Date(s.date).getTime()) / 3600000);
        const timeLabel = hoursAgo < 1 ? "< 1h ago" : hoursAgo < 24 ? `${hoursAgo}h ago` : `${Math.round(hoursAgo / 24)}d ago`;

        L.marker([s.lat, s.lng], { icon }).addTo(map).bindPopup(
          `<div style="font-family:monospace;font-size:12px;max-width:300px;">
            <b style="color:${escapeHtml(color)}">${s.pod ? escapeHtml(s.pod + " Pod") : escapeHtml(s.species)}</b>
            ${s.count > 0 ? `<span style="color:#888;margin-left:4px;">(${s.count} animals)</span>` : ""}
            <br/>
            <span style="color:#888">Location:</span> ${escapeHtml(s.location)}<br/>
            <span style="color:#888">Time:</span> ${escapeHtml(timeLabel)}<br/>
            ${s.behavior ? `<span style="color:#888">Behavior:</span> ${escapeHtml(s.behavior)}<br/>` : ""}
            ${s.direction ? `<span style="color:#888">Direction:</span> ${escapeHtml(s.direction)}<br/>` : ""}
            <span style="color:#888">Source:</span> ${escapeHtml(s.source)}<br/>
            <p style="color:#aaa;margin-top:4px;font-size:11px;">${escapeHtml(s.description)}</p>
          </div>`
        );

        // Recent sighting pulse
        if (hoursAgo < 6) {
          L.circle([s.lat, s.lng], {
            radius: 3000,
            color,
            fillColor: color,
            fillOpacity: 0.1,
            weight: 1,
          }).addTo(map);
        }
      });
    }

    // Hydrophone stations
    if (showHydrophones) {
      hydrophones.forEach(h => {
        const color = h.detectionType === "orca_calls" ? "#22c55e" : h.status === "degraded" ? "#f59e0b" : h.noiseLevel > 115 ? "#ef4444" : "#3b82f6";
        const icon = L.divIcon({
          className: "hydro-marker",
          html: `<div style="
            width: 20px; height: 20px; border-radius: 4px;
            background: #1a1a2e; border: 2px solid ${color};
            display: flex; align-items: center; justify-content: center;
            font-size: 12px; color: ${color};
            box-shadow: 0 0 6px ${color};
          ">${h.detectionType === "orca_calls" ? "🔊" : "🎙"}</div>`,
          iconSize: [20, 20],
          iconAnchor: [10, 10],
        });

        L.marker([h.lat, h.lng], { icon }).addTo(map).bindPopup(
          `<div style="font-family:monospace;font-size:12px;">
            <b style="color:${escapeHtml(color)}">${escapeHtml(h.name)}</b><br/>
            Status: ${escapeHtml(h.status.toUpperCase())}<br/>
            Noise: ${h.noiseLevel} dB<br/>
            ${h.detectionType ? `Detection: <span style="color:${h.detectionType === "orca_calls" ? "#22c55e" : "#888"}">${escapeHtml(h.detectionType.replace(/_/g, " "))}</span><br/>` : ""}
            <a href="#" style="color:#3b82f6;font-size:10px;">Listen live on Orcasound</a>
          </div>`
        );
      });
    }

    // Buoys
    if (showBuoys) {
      buoys.forEach(b => {
        L.circleMarker([b.lat, b.lng], {
          radius: 5,
          color: "#06b6d4",
          fillColor: "#06b6d4",
          fillOpacity: 0.6,
          weight: 1,
        }).addTo(map).bindPopup(
          `<div style="font-family:monospace;font-size:12px;">
            <b style="color:#06b6d4">${escapeHtml(b.name)}</b><br/>
            Water: ${b.waterTemp}°C | Wind: ${Math.round(b.windSpeed)} kts
          </div>`
        );
      });
    }

    // Water quality
    if (showWater) {
      waterStations.forEach(w => {
        const color = w.status === "critical" ? "#ef4444" : w.status === "poor" ? "#f97316" : w.status === "fair" ? "#eab308" : "#22c55e";
        L.circleMarker([w.lat, w.lng], {
          radius: 8,
          color,
          fillColor: color,
          fillOpacity: 0.4,
          weight: 2,
        }).addTo(map).bindPopup(
          `<div style="font-family:monospace;font-size:12px;">
            <b>${escapeHtml(w.name)}</b><br/>
            DO: ${w.dissolvedOxygen} mg/L<br/>
            Status: <span style="color:${escapeHtml(color)}">${escapeHtml(w.status.toUpperCase())}</span>
          </div>`
        );
      });
    }
  }, [mapInstance, sightings, hydrophones, buoys, waterStations, showSightings, showHabitat, showHydrophones, showBuoys, showWater]);

  return (
    <div className="relative w-full h-full">
      <div ref={mapRef} className="w-full h-full" />

      <div className="absolute top-3 right-3 z-[1000] bg-zinc-900/90 border border-zinc-700 rounded-lg p-3 space-y-2 text-xs">
        <div className="text-zinc-400 font-semibold uppercase tracking-wider mb-1">Layers</div>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={showSightings} onChange={e => setShowSightings(e.target.checked)} className="accent-purple-500" />
          <span className="text-zinc-300">Sightings ({sightings.filter(s => s.lat).length})</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={showHabitat} onChange={e => setShowHabitat(e.target.checked)} className="accent-blue-500" />
          <span className="text-zinc-300">Critical Habitat ({criticalHabitat.length})</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={showHydrophones} onChange={e => setShowHydrophones(e.target.checked)} className="accent-green-500" />
          <span className="text-zinc-300">Hydrophones ({hydrophones.length})</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={showBuoys} onChange={e => setShowBuoys(e.target.checked)} className="accent-cyan-500" />
          <span className="text-zinc-300">Weather Buoys</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={showWater} onChange={e => setShowWater(e.target.checked)} className="accent-yellow-500" />
          <span className="text-zinc-300">Water Quality</span>
        </label>

        <div className="border-t border-zinc-700 pt-2 mt-2 space-y-1">
          <div className="text-zinc-500 uppercase tracking-wider" style={{ fontSize: 9 }}>Pods</div>
          {Object.entries(POD_COLORS).map(([name, color]) => (
            <div key={name} className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />
              <span className="text-zinc-400">{name} Pod</span>
            </div>
          ))}
          <div className="text-zinc-500 uppercase tracking-wider mt-1" style={{ fontSize: 9 }}>Habitat</div>
          {[["Core", "#3b82f6"], ["Foraging", "#22c55e"], ["Transit", "#f59e0b"], ["Seasonal", "#a855f7"]].map(([name, color]) => (
            <div key={name} className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />
              <span className="text-zinc-400">{name}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
