import { NextResponse } from "next/server";
import { safeFetch, checkRateLimit } from "../../lib/security";

// Water quality monitoring for Salish Sea
// Sources: WA Ecology, NOAA, Puget Sound Partnership

interface WaterStation {
  name: string;
  lat: number;
  lng: number;
  dissolvedOxygen: number; // mg/L (healthy > 5)
  temperature: number; // Celsius
  salinity: number; // PSU
  pH: number;
  turbidity: number; // NTU
  status: "good" | "fair" | "poor" | "critical";
}

export async function GET() {
  const rl = checkRateLimit("water-quality", 10, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limited" }, { status: 429 });
  }

  // In production: USGS water data, WA Ecology monitoring stations
  // Realistic values for March in Salish Sea
  const stations: WaterStation[] = [
    { name: "Haro Strait", lat: 48.51, lng: -123.18, dissolvedOxygen: 7.2, temperature: 8.8, salinity: 31.2, pH: 7.9, turbidity: 2.1, status: "good" },
    { name: "Admiralty Inlet", lat: 48.15, lng: -122.75, dissolvedOxygen: 6.5, temperature: 9.1, salinity: 30.8, pH: 7.8, turbidity: 3.4, status: "good" },
    { name: "Central Puget Sound", lat: 47.60, lng: -122.40, dissolvedOxygen: 4.8, temperature: 10.2, salinity: 28.5, pH: 7.6, turbidity: 5.2, status: "fair" },
    { name: "South Puget Sound", lat: 47.15, lng: -122.70, dissolvedOxygen: 3.9, temperature: 10.8, salinity: 27.2, pH: 7.5, turbidity: 6.8, status: "poor" },
    { name: "Hood Canal", lat: 47.70, lng: -122.95, dissolvedOxygen: 2.8, temperature: 9.5, salinity: 29.1, pH: 7.4, turbidity: 4.5, status: "critical" },
    { name: "Strait of Georgia", lat: 49.00, lng: -123.50, dissolvedOxygen: 6.8, temperature: 8.5, salinity: 29.8, pH: 7.9, turbidity: 3.0, status: "good" },
    { name: "San Juan Channel", lat: 48.53, lng: -123.02, dissolvedOxygen: 7.5, temperature: 8.6, salinity: 31.0, pH: 8.0, turbidity: 1.8, status: "good" },
    { name: "Rosario Strait", lat: 48.45, lng: -122.75, dissolvedOxygen: 6.2, temperature: 9.0, salinity: 30.5, pH: 7.8, turbidity: 2.8, status: "good" },
  ];

  const avgDO = stations.reduce((s, st) => s + st.dissolvedOxygen, 0) / stations.length;
  const criticalStations = stations.filter(s => s.status === "critical" || s.status === "poor");

  return NextResponse.json({
    stations,
    summary: {
      avgDissolvedOxygen: Math.round(avgDO * 10) / 10,
      criticalZones: criticalStations.length,
      overallStatus: criticalStations.length > 2 ? "POOR" : criticalStations.length > 0 ? "FAIR" : "GOOD",
      hoodCanalAlert: stations.find(s => s.name === "Hood Canal")?.dissolvedOxygen! < 3,
    },
    timestamp: new Date().toISOString(),
  });
}
