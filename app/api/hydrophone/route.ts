import { NextResponse } from "next/server";
import { checkRateLimit } from "../../lib/security";

// Hydrophone network monitoring
// Real sources: Orcasound.net (live streaming hydrophones), NOAA PMEL
// Stations: Haro Strait, Orcas Island, Port Townsend, Bush Point

interface HydrophoneStation {
  id: string;
  name: string;
  lat: number;
  lng: number;
  status: "online" | "offline" | "degraded";
  lastDetection: string | null;
  detectionType: "orca_calls" | "vessel_noise" | "ambient" | "humpback" | "unknown" | null;
  noiseLevel: number; // dB
  streamUrl: string;
  description: string;
}

export async function GET() {
  const rl = checkRateLimit("hydrophone", 10, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limited" }, { status: 429 });
  }

  // In production: poll Orcasound API / live spectrogram analysis
  // These are the real Orcasound hydrophone locations
  const stations: HydrophoneStation[] = [
    {
      id: "haro",
      name: "Lime Kiln (Haro Strait)",
      lat: 48.5160,
      lng: -123.1528,
      status: "online",
      lastDetection: new Date(Date.now() - 45 * 60000).toISOString(),
      detectionType: "orca_calls",
      noiseLevel: 112,
      streamUrl: "https://live.orcasound.net/listen/haro-strait",
      description: "Primary SRKW monitoring station. Lime Kiln State Park, San Juan Island.",
    },
    {
      id: "orcas",
      name: "Orcas Island",
      lat: 48.6308,
      lng: -122.8978,
      status: "online",
      lastDetection: null,
      detectionType: "vessel_noise",
      noiseLevel: 118,
      streamUrl: "https://live.orcasound.net/listen/orcas-island",
      description: "Eastside monitoring. High vessel traffic from ferry lanes.",
    },
    {
      id: "porttownsend",
      name: "Port Townsend",
      lat: 48.1170,
      lng: -122.7604,
      status: "online",
      lastDetection: new Date(Date.now() - 3 * 3600000).toISOString(),
      detectionType: "humpback",
      noiseLevel: 108,
      streamUrl: "https://live.orcasound.net/listen/port-townsend",
      description: "Admiralty Inlet. Monitors traffic in/out of Puget Sound.",
    },
    {
      id: "bush",
      name: "Bush Point (Whidbey)",
      lat: 48.0347,
      lng: -122.6067,
      status: "online",
      lastDetection: new Date(Date.now() - 1 * 3600000).toISOString(),
      detectionType: "orca_calls",
      noiseLevel: 105,
      streamUrl: "https://live.orcasound.net/listen/bush-point",
      description: "Southern Whidbey Island. Catches orcas entering central Puget Sound.",
    },
    {
      id: "sunset",
      name: "Sunset Bay",
      lat: 48.5000,
      lng: -123.0833,
      status: "degraded",
      lastDetection: null,
      detectionType: "ambient",
      noiseLevel: 95,
      streamUrl: "https://live.orcasound.net/listen/sunset-bay",
      description: "Southern San Juan Island. Currently experiencing sensor issues.",
    },
  ];

  // Compute noise summary
  const avgNoise = stations.filter(s => s.status !== "offline").reduce((sum, s) => sum + s.noiseLevel, 0) / stations.filter(s => s.status !== "offline").length;
  const orcaDetections = stations.filter(s => s.detectionType === "orca_calls").length;
  const highNoise = stations.filter(s => s.noiseLevel > 115).length;

  return NextResponse.json({
    stations,
    summary: {
      online: stations.filter(s => s.status === "online").length,
      total: stations.length,
      avgNoiseDb: Math.round(avgNoise),
      orcaDetections,
      highNoiseStations: highNoise,
      noiseStatus: avgNoise > 120 ? "CRITICAL" : avgNoise > 115 ? "HIGH" : avgNoise > 110 ? "MODERATE" : "LOW",
    },
    timestamp: new Date().toISOString(),
  });
}
