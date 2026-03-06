import { NextResponse } from "next/server";
import { safeFetch, sanitizeExternalString, checkRateLimit, safeNumber } from "../../lib/security";

const MAP_KEY = process.env.FIRMS_MAP_KEY || "";
const X_BEARER = process.env.X_BEARER_TOKEN || "";

// Known military, nuclear, oil, and strategic sites in the conflict theater
const KNOWN_SITES = [
  // Iran - Nuclear
  { name: "Natanz Nuclear Complex", lat: 33.4736, lng: 51.9281, type: "nuclear", country: "Iran" },
  { name: "Fordow Nuclear Facility", lat: 33.7219, lng: 51.7267, type: "nuclear", country: "Iran" },
  { name: "Isfahan Nuclear Technology Centre", lat: 32.6546, lng: 51.6780, type: "nuclear", country: "Iran" },
  { name: "Bushehr Nuclear Power Plant", lat: 28.8325, lng: 50.8879, type: "nuclear", country: "Iran" },
  { name: "Arak Heavy Water Reactor", lat: 34.3815, lng: 49.2433, type: "nuclear", country: "Iran" },
  // Iran - Military
  { name: "Parchin Military Complex", lat: 35.5228, lng: 51.7708, type: "military", country: "Iran" },
  { name: "Tabriz Missile Base", lat: 38.0792, lng: 46.2887, type: "military", country: "Iran" },
  { name: "Bandar Abbas Naval Base", lat: 27.1832, lng: 56.2747, type: "military", country: "Iran" },
  { name: "Chabahar Port/Base", lat: 25.3060, lng: 60.6430, type: "military", country: "Iran" },
  { name: "Konarak Naval/Drone Facilities", lat: 25.3792, lng: 57.7781, type: "military", country: "Iran" },
  { name: "Zahedan Airbase", lat: 29.4753, lng: 60.8806, type: "military", country: "Iran" },
  { name: "Choqa Balk-e Drone Facility", lat: 35.2350, lng: 53.1820, type: "military", country: "Iran" },
  { name: "Mehrabad Air Base (Tehran)", lat: 35.6892, lng: 51.3148, type: "military", country: "Iran" },
  { name: "Isfahan Air Base", lat: 32.7500, lng: 51.8614, type: "military", country: "Iran" },
  { name: "Dezful Missile Base", lat: 32.3833, lng: 48.3833, type: "military", country: "Iran" },
  { name: "Shahrud Missile Test Site", lat: 36.4252, lng: 55.0021, type: "military", country: "Iran" },
  // Iran - Oil/Energy
  { name: "Kharg Island Oil Terminal", lat: 29.2333, lng: 50.3167, type: "oil", country: "Iran" },
  { name: "Abadan Refinery", lat: 30.3392, lng: 48.2948, type: "oil", country: "Iran" },
  { name: "Bandar Imam Khomeini Petrochem", lat: 30.4275, lng: 49.0767, type: "oil", country: "Iran" },
  { name: "South Pars Gas Field (onshore)", lat: 27.5, lng: 52.5, type: "oil", country: "Iran" },
  { name: "Assaluyeh Gas Complex", lat: 27.4803, lng: 52.6044, type: "oil", country: "Iran" },
  // Iraq
  { name: "Al-Asad Air Base", lat: 33.7856, lng: 42.4411, type: "military", country: "Iraq" },
  { name: "Erbil Air Base", lat: 36.2376, lng: 43.9631, type: "military", country: "Iraq" },
  { name: "Ain al-Asad", lat: 33.7997, lng: 42.4392, type: "military", country: "Iraq" },
  { name: "Balad Air Base", lat: 33.9403, lng: 44.3614, type: "military", country: "Iraq" },
  { name: "Basra Oil Terminal", lat: 30.5, lng: 48.2, type: "oil", country: "Iraq" },
  { name: "Rumaila Oil Field", lat: 30.6, lng: 47.3, type: "oil", country: "Iraq" },
  // Turkey
  { name: "Incirlik Air Base", lat: 37.0021, lng: 35.4259, type: "military", country: "Turkey" },
  { name: "Diyarbakir Air Base", lat: 37.8939, lng: 40.2017, type: "military", country: "Turkey" },
  { name: "Batman Air Base", lat: 37.9289, lng: 41.1186, type: "military", country: "Turkey" },
  { name: "Malatya/Kurecik Radar", lat: 38.3697, lng: 38.3208, type: "military", country: "Turkey" },
  { name: "Ceyhan Oil Terminal (BTC)", lat: 36.8850, lng: 35.9530, type: "oil", country: "Turkey" },
  // Gulf
  { name: "Al-Udeid Air Base", lat: 25.1172, lng: 51.3150, type: "military", country: "Qatar" },
  { name: "Al Dhafra Air Base", lat: 24.2483, lng: 54.5475, type: "military", country: "UAE" },
  { name: "Jebel Ali Port", lat: 25.0064, lng: 55.0580, type: "infrastructure", country: "UAE" },
  { name: "Ras Tanura Oil Terminal", lat: 26.6444, lng: 50.1547, type: "oil", country: "Saudi Arabia" },
  // Syria
  { name: "Al-Tanf Base", lat: 33.5100, lng: 38.6667, type: "military", country: "Syria" },
  { name: "Deir ez-Zor (US base)", lat: 35.3333, lng: 40.1500, type: "military", country: "Syria" },
  // Azerbaijan
  { name: "Nakhchivan Airport", lat: 39.1888, lng: 45.4584, type: "infrastructure", country: "Azerbaijan" },
];

interface FirmsPoint {
  latitude: number;
  longitude: number;
  brightness: number;
  acq_date: string;
  acq_time: string;
  confidence: string;
  frp: number;
}

interface EnrichedHotspot {
  lat: number;
  lng: number;
  brightness: number;
  frp: number;
  confidence: string;
  date: string;
  time: string;
  nearestSite: { name: string; type: string; country: string; distKm: number } | null;
  cluster: string;
  assessment: "likely_strike" | "military_activity" | "oil_fire" | "industrial" | "agricultural" | "unknown";
  assessmentConfidence: "high" | "medium" | "low";
  placeName: string;
}

interface Cluster {
  id: string;
  centroid: { lat: number; lng: number };
  count: number;
  maxFrp: number;
  avgBrightness: number;
  nearestSite: EnrichedHotspot["nearestSite"];
  assessment: string;
  assessmentConfidence: string;
  placeName: string;
  hotspots: EnrichedHotspot[];
  newsContext: string[];
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function findNearestSite(lat: number, lng: number): EnrichedHotspot["nearestSite"] {
  let nearest = null;
  let minDist = Infinity;
  for (const site of KNOWN_SITES) {
    const dist = haversineKm(lat, lng, site.lat, site.lng);
    if (dist < minDist) {
      minDist = dist;
      nearest = { name: site.name, type: site.type, country: site.country, distKm: Math.round(dist * 10) / 10 };
    }
  }
  return nearest && nearest.distKm <= 75 ? nearest : null;
}

function assessHotspot(point: FirmsPoint, nearestSite: EnrichedHotspot["nearestSite"]): { assessment: EnrichedHotspot["assessment"]; confidence: EnrichedHotspot["assessmentConfidence"] } {
  const highFrp = point.frp > 30;
  const highBright = point.brightness > 340;
  const highConf = point.confidence === "h" || point.confidence === "high";
  const nearMilitary = nearestSite && (nearestSite.type === "military" || nearestSite.type === "nuclear") && nearestSite.distKm < 20;
  const nearOil = nearestSite && nearestSite.type === "oil" && nearestSite.distKm < 30;

  if (nearMilitary && (highFrp || highBright)) return { assessment: "likely_strike", confidence: "high" };
  if (nearMilitary) return { assessment: "military_activity", confidence: "medium" };
  if (nearOil && highFrp) return { assessment: "oil_fire", confidence: "high" };
  if (nearOil) return { assessment: "oil_fire", confidence: "medium" };
  if (highFrp && highConf) return { assessment: "industrial", confidence: "medium" };
  if (point.frp < 5 && !highConf) return { assessment: "agricultural", confidence: "low" };
  return { assessment: "unknown", confidence: "low" };
}

function clusterHotspots(points: EnrichedHotspot[], radiusKm: number = 10): Cluster[] {
  const clusters: Cluster[] = [];
  const assigned = new Set<number>();

  // Sort by FRP descending so highest-intensity hotspots seed clusters
  const sorted = points.map((p, i) => ({ ...p, idx: i })).sort((a, b) => b.frp - a.frp);

  for (const point of sorted) {
    if (assigned.has(point.idx)) continue;

    const cluster: EnrichedHotspot[] = [point];
    assigned.add(point.idx);

    for (const other of sorted) {
      if (assigned.has(other.idx)) continue;
      if (haversineKm(point.lat, point.lng, other.lat, other.lng) <= radiusKm) {
        cluster.push(other);
        assigned.add(other.idx);
      }
    }

    const centLat = cluster.reduce((s, p) => s + p.lat, 0) / cluster.length;
    const centLng = cluster.reduce((s, p) => s + p.lng, 0) / cluster.length;
    const maxFrp = Math.max(...cluster.map((p) => p.frp));
    const avgBright = cluster.reduce((s, p) => s + p.brightness, 0) / cluster.length;

    // Use best assessment in cluster
    const bestAssessment = cluster.find((p) => p.assessment === "likely_strike")?.assessment
      || cluster.find((p) => p.assessment === "military_activity")?.assessment
      || cluster.find((p) => p.assessment === "oil_fire")?.assessment
      || cluster[0].assessment;

    const bestConfidence = cluster.find((p) => p.assessmentConfidence === "high")?.assessmentConfidence
      || cluster.find((p) => p.assessmentConfidence === "medium")?.assessmentConfidence
      || "low";

    clusters.push({
      id: `cluster-${clusters.length}`,
      centroid: { lat: Math.round(centLat * 1000) / 1000, lng: Math.round(centLng * 1000) / 1000 },
      count: cluster.length,
      maxFrp: Math.round(maxFrp * 10) / 10,
      avgBrightness: Math.round(avgBright),
      nearestSite: cluster.find((p) => p.nearestSite)?.nearestSite || null,
      assessment: bestAssessment,
      assessmentConfidence: bestConfidence,
      placeName: cluster.find((p) => p.placeName)?.placeName || "",
      hotspots: cluster,
      newsContext: [],
    });
  }

  return clusters.sort((a, b) => b.maxFrp - a.maxFrp);
}

async function searchXForLocation(searchTerm: string): Promise<{ text: string; date: string; metrics: { retweets: number; likes: number } }[]> {
  if (!X_BEARER) return [];
  try {
    const query = `${searchTerm} (fire OR explosion OR strike OR attack OR bomb OR damage OR smoke) -is:retweet lang:en`;
    const url = `https://api.x.com/2/tweets/search/recent?query=${encodeURIComponent(query)}&max_results=10&tweet.fields=created_at,public_metrics&sort_order=relevancy`;
    const res = await safeFetch(url, {
      headers: {
        "Authorization": `Bearer ${X_BEARER}`,
        "User-Agent": "OSINT-Dashboard/1.0",
      },
    }, { timeoutMs: 8000, maxBytes: 500000 });

    if (!res.ok) return [];
    const data = await res.json();
    return (data.data || []).slice(0, 5).map((t: Record<string, unknown>) => ({
      text: sanitizeExternalString(String(t.text || ""), 300),
      date: String(t.created_at || ""),
      metrics: {
        retweets: (t.public_metrics as Record<string, number>)?.retweet_count || 0,
        likes: (t.public_metrics as Record<string, number>)?.like_count || 0,
      },
    }));
  } catch {
    return [];
  }
}

export async function GET() {
  const rl = checkRateLimit("firms-enriched", 10, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ clusters: [], error: "Rate limited" }, { status: 429 });
  }

  if (!MAP_KEY) {
    return NextResponse.json({ clusters: [], error: "FIRMS_MAP_KEY not configured" });
  }

  try {
    // Fetch FIRMS data
    const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${MAP_KEY}/VIIRS_SNPP_NRT/25,20,66,45/2`;
    const res = await safeFetch(url, {
      next: { revalidate: 900 }, // 15 min cache
      headers: { "User-Agent": "OSINT-Dashboard/1.0" },
    }, { timeoutMs: 30000, maxBytes: 20 * 1024 * 1024 });

    if (!res.ok) {
      return NextResponse.json({ clusters: [], error: "FIRMS API error" });
    }

    const csv = await res.text();
    const lines = csv.trim().split("\n");
    if (lines.length < 2) {
      return NextResponse.json({ clusters: [], count: 0 });
    }

    const headers = lines[0].split(",");
    const latIdx = headers.indexOf("latitude");
    const lngIdx = headers.indexOf("longitude");
    const brightIdx = headers.indexOf("bright_ti4") !== -1 ? headers.indexOf("bright_ti4") : headers.indexOf("brightness");
    const dateIdx = headers.indexOf("acq_date");
    const timeIdx = headers.indexOf("acq_time");
    const confIdx = headers.indexOf("confidence");
    const frpIdx = headers.indexOf("frp");

    // Parse all points
    const points: FirmsPoint[] = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",");
      points.push({
        latitude: safeNumber(cols[latIdx], -90, 90, 0),
        longitude: safeNumber(cols[lngIdx], -180, 180, 0),
        brightness: safeNumber(cols[brightIdx], 0, 1000, 0),
        acq_date: sanitizeExternalString(cols[dateIdx], 20),
        acq_time: sanitizeExternalString(cols[timeIdx], 10),
        confidence: sanitizeExternalString(cols[confIdx], 20),
        frp: safeNumber(cols[frpIdx], 0, 100000, 0),
      });
    }

    // Enrich each point
    const enriched: EnrichedHotspot[] = points
      .filter((p) => p.latitude !== 0 || p.longitude !== 0)
      .map((p) => {
        const nearestSite = findNearestSite(p.latitude, p.longitude);
        const { assessment, confidence } = assessHotspot(p, nearestSite);
        return {
          lat: p.latitude,
          lng: p.longitude,
          brightness: p.brightness,
          frp: p.frp,
          confidence: p.confidence,
          date: p.acq_date,
          time: p.acq_time,
          nearestSite,
          cluster: "",
          assessment,
          assessmentConfidence: confidence,
          placeName: nearestSite ? `Near ${nearestSite.name}` : "",
        };
      });

    // Cluster
    const clusters = clusterHotspots(enriched, 10);

    // Reverse geocode top clusters (Nominatim, max 5 to respect rate limit)
    const topClusters = clusters.slice(0, 8);
    for (const cluster of topClusters) {
      if (!cluster.placeName) {
        try {
          const geoUrl = `https://nominatim.openstreetmap.org/reverse?lat=${cluster.centroid.lat}&lon=${cluster.centroid.lng}&format=json&zoom=10&accept-language=en`;
          const geoRes = await safeFetch(geoUrl, {
            headers: { "User-Agent": "OSINT-Dashboard/1.0 (conflict-monitor)" },
          }, { timeoutMs: 5000, maxBytes: 50000 });
          if (geoRes.ok) {
            const geo = await geoRes.json();
            const addr = geo.address || {};
            cluster.placeName = sanitizeExternalString(
              [addr.city || addr.town || addr.village || addr.county, addr.state, addr.country]
                .filter(Boolean).join(", "),
              100
            );
          }
          await new Promise((r) => setTimeout(r, 1100));
        } catch { /* skip geocoding */ }
      }

      // Search X for social context on significant clusters
      if (X_BEARER && (cluster.assessment === "likely_strike" || cluster.assessment === "military_activity" || cluster.assessment === "oil_fire" || cluster.maxFrp > 30)) {
        const searchTerm = cluster.nearestSite?.name || cluster.placeName || `Iran ${cluster.centroid.lat.toFixed(1)}`;
        const tweets = await searchXForLocation(searchTerm);
        cluster.newsContext = tweets.map((t) => `[${t.metrics.retweets}RT/${t.metrics.likes}L] ${t.text}`);
      }
    }

    // Stats
    const stats = {
      total: enriched.length,
      likelyStrikes: enriched.filter((e) => e.assessment === "likely_strike").length,
      militaryActivity: enriched.filter((e) => e.assessment === "military_activity").length,
      oilFires: enriched.filter((e) => e.assessment === "oil_fire").length,
      industrial: enriched.filter((e) => e.assessment === "industrial").length,
      agricultural: enriched.filter((e) => e.assessment === "agricultural").length,
      unknown: enriched.filter((e) => e.assessment === "unknown").length,
      highConfidence: enriched.filter((e) => e.confidence === "h" || e.confidence === "high").length,
    };

    // Return top 50 clusters (covers all significant events)
    return NextResponse.json({
      clusters: clusters.slice(0, 50).map((c) => ({
        ...c,
        hotspots: undefined, // Don't send individual points for top-level response
        hotspotCount: c.count,
      })),
      totalHotspots: enriched.length,
      clusterCount: clusters.length,
      stats,
      source: "NASA FIRMS VIIRS_SNPP_NRT + Known Site Database",
      region: "Iran/Turkey/Iraq/Syria/Gulf (25-66E, 20-45N)",
      period: "48 hours",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("FIRMS enriched error:", error instanceof Error ? error.message : "Unknown");
    return NextResponse.json({ clusters: [], error: "Failed to fetch/enrich FIRMS data" });
  }
}
