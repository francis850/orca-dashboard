// Cross-source correlation engine
// Detects when multiple data sources converge on the same event

interface GeoPoint {
  lat: number;
  lng: number;
  source: string;
  type: string;
  timestamp: string;
  confidence: number;
  detail: string;
}

interface Incident {
  id: string;
  lat: number;
  lng: number;
  radius: number; // km
  sources: string[];
  sourceCount: number;
  confidence: "low" | "medium" | "high" | "confirmed";
  type: string;
  summary: string;
  events: GeoPoint[];
  firstSeen: string;
  lastSeen: string;
}

// Haversine distance in km
function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const CLUSTER_RADIUS_KM = 30; // Points within 30km are considered same incident

export function correlateEvents(points: GeoPoint[]): Incident[] {
  if (points.length === 0) return [];

  // Cluster points by proximity
  const used = new Set<number>();
  const clusters: GeoPoint[][] = [];

  for (let i = 0; i < points.length; i++) {
    if (used.has(i)) continue;
    const cluster: GeoPoint[] = [points[i]];
    used.add(i);

    for (let j = i + 1; j < points.length; j++) {
      if (used.has(j)) continue;
      const dist = distanceKm(points[i].lat, points[i].lng, points[j].lat, points[j].lng);
      if (dist <= CLUSTER_RADIUS_KM) {
        cluster.push(points[j]);
        used.add(j);
      }
    }

    // Only keep clusters with 2+ events from different sources
    const uniqueSources = new Set(cluster.map((p) => p.source));
    if (uniqueSources.size >= 2 || cluster.length >= 3) {
      clusters.push(cluster);
    }
  }

  // Convert clusters to incidents
  return clusters.map((cluster, idx): Incident => {
    const sources = [...new Set(cluster.map((p) => p.source))];
    const avgLat = cluster.reduce((s, p) => s + p.lat, 0) / cluster.length;
    const avgLng = cluster.reduce((s, p) => s + p.lng, 0) / cluster.length;
    const dates = cluster.map((p) => p.timestamp).sort();

    // Confidence based on source diversity
    let confidence: Incident["confidence"] = "low";
    if (sources.length >= 4) confidence = "confirmed";
    else if (sources.length >= 3) confidence = "high";
    else if (sources.length >= 2) confidence = "medium";

    // Determine incident type from event types
    const types = cluster.map((p) => p.type);
    let type = "Unknown Activity";
    if (types.some((t) => t.includes("thermal") || t.includes("fire"))) {
      type = types.some((t) => t.includes("strike") || t.includes("explosion"))
        ? "Possible Strike" : "Thermal Event";
    } else if (types.some((t) => t.includes("military") || t.includes("flight"))) {
      type = "Military Activity";
    } else if (types.some((t) => t.includes("conflict") || t.includes("battle"))) {
      type = "Armed Conflict";
    }

    const summary = `${type} detected by ${sources.join(", ")} — ${cluster.length} events within ${CLUSTER_RADIUS_KM}km`;

    return {
      id: `INC-${Date.now().toString(36)}-${idx}`,
      lat: avgLat,
      lng: avgLng,
      radius: CLUSTER_RADIUS_KM,
      sources,
      sourceCount: sources.length,
      confidence,
      type,
      summary,
      events: cluster,
      firstSeen: dates[0] || new Date().toISOString(),
      lastSeen: dates[dates.length - 1] || new Date().toISOString(),
    };
  }).sort((a, b) => b.sourceCount - a.sourceCount);
}

// Anomaly detection for pattern alerting
export interface Anomaly {
  type: "flight_spike" | "firms_cluster" | "tone_crash" | "revisit_gap" | "oref_active";
  severity: "info" | "warning" | "critical";
  title: string;
  detail: string;
  value: number;
  threshold: number;
  timestamp: string;
}

export function detectFlightAnomalies(
  current: { totalCount: number; counts: { military: number; unknown: number } },
  baseline: { avgTotal: number; avgMilitary: number } | null,
): Anomaly[] {
  const anomalies: Anomaly[] = [];
  if (!baseline) return anomalies;

  const milCount = current.counts.military + current.counts.unknown;
  const milRatio = milCount / Math.max(1, current.totalCount);

  // Military/unknown aircraft spike
  if (milCount > baseline.avgMilitary * 2 && milCount > 5) {
    anomalies.push({
      type: "flight_spike",
      severity: milCount > baseline.avgMilitary * 3 ? "critical" : "warning",
      title: "Military flight surge",
      detail: `${milCount} mil/unknown aircraft vs baseline ${Math.round(baseline.avgMilitary)}`,
      value: milCount,
      threshold: baseline.avgMilitary * 2,
      timestamp: new Date().toISOString(),
    });
  }

  // Unusual military ratio
  if (milRatio > 0.3 && current.totalCount > 20) {
    anomalies.push({
      type: "flight_spike",
      severity: "warning",
      title: "High military ratio",
      detail: `${Math.round(milRatio * 100)}% of tracked aircraft are military/unknown`,
      value: milRatio,
      threshold: 0.3,
      timestamp: new Date().toISOString(),
    });
  }

  return anomalies;
}

export function detectFirmsAnomalies(
  firmsPoints: { latitude: number; longitude: number; frp: number }[],
  knownSites: { name: string; lat: number; lng: number }[],
): Anomaly[] {
  const anomalies: Anomaly[] = [];

  // Check if FIRMS hotspots cluster near known military/nuclear sites
  for (const site of knownSites) {
    const nearby = firmsPoints.filter(
      (p) => distanceKm(p.latitude, p.longitude, site.lat, site.lng) < 15
    );
    if (nearby.length >= 2) {
      const avgFrp = nearby.reduce((s, p) => s + p.frp, 0) / nearby.length;
      anomalies.push({
        type: "firms_cluster",
        severity: nearby.length >= 5 ? "critical" : "warning",
        title: `Thermal cluster near ${site.name}`,
        detail: `${nearby.length} hotspots within 15km, avg FRP ${Math.round(avgFrp)} MW`,
        value: nearby.length,
        threshold: 2,
        timestamp: new Date().toISOString(),
      });
    }
  }

  return anomalies;
}

export function detectTensionAnomalies(
  tensions: { pair: string; score: number; trend: string }[],
): Anomaly[] {
  const anomalies: Anomaly[] = [];

  for (const t of tensions) {
    if (t.score >= 85) {
      anomalies.push({
        type: "tone_crash",
        severity: t.score >= 95 ? "critical" : "warning",
        title: `${t.pair} tension spike`,
        detail: `Score ${t.score}/100, trend: ${t.trend}`,
        value: t.score,
        threshold: 85,
        timestamp: new Date().toISOString(),
      });
    }
  }

  return anomalies;
}
