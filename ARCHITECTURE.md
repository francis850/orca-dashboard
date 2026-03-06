# OSINT Dashboard — Architecture Reference

**Version:** 6.0 | **Stack:** Next.js 16.1.6, React 19, Tailwind v4, Leaflet, Vercel
**Live:** https://osint-deploy.vercel.app
**Vercel Team:** `francis-5890s-projects`
**Deploy:** `rsync` to `/tmp/osint-deploy/` (non-git dir), then `npx vercel --prod --yes --scope francis-5890s-projects`

---

## Project Structure

```
osint-dashboard/
├── app/
│   ├── page.tsx                    # Main dashboard layout (responsive grid)
│   ├── layout.tsx                  # Root layout
│   ├── globals.css                 # Tailwind imports
│   ├── lib/
│   │   └── security.ts            # safeFetch, checkRateLimit, sanitizeExternalString, escapeHtml
│   ├── data/
│   │   └── strikes.ts             # Static confirmed strike data (22 entries, Feb 28 - Mar 6)
│   ├── api/                       # 22 API routes (all server-side)
│   │   ├── acled/route.ts
│   │   ├── alerts/route.ts        # Alert rules engine (7 rules, cross-source)
│   │   ├── analysis/route.ts      # Threat analysis + anomaly detection
│   │   ├── casualties/route.ts    # GDELT casualty extraction
│   │   ├── firms/route.ts         # NASA FIRMS raw hotspots
│   │   ├── firms-enriched/route.ts # Clustered FIRMS + known sites + X enrichment
│   │   ├── flights/route.ts       # OpenSky flight tracking
│   │   ├── gdelt/route.ts         # GDELT tension scores
│   │   ├── historical/route.ts    # April 2024 pattern comparison
│   │   ├── hormuz/route.ts        # Strait of Hormuz monitoring
│   │   ├── kurdish/route.ts       # Kurdish rhetoric signal tracking
│   │   ├── livefeed/route.ts      # GDELT live event feed (4 queries)
│   │   ├── news/route.ts          # General news feed
│   │   ├── notams/route.ts        # Airspace restrictions via GDELT
│   │   ├── oil-price/route.ts     # Brent/WTI/BTC via Yahoo Finance
│   │   ├── oref/route.ts          # Israel Home Front Command alerts
│   │   ├── polymarket/route.ts    # Manifold Markets + Polymarket
│   │   ├── satellite/route.ts     # Sentinel-1 SAR imagery
│   │   ├── sentiment/route.ts     # GDELT tone timeline (7-day)
│   │   ├── shipping/route.ts      # Maritime intelligence via GDELT
│   │   ├── snapshot/route.ts      # In-memory state snapshots (correlation)
│   │   └── turkish-media/route.ts # RSS from Daily Sabah, TRT, Anadolu
│   └── components/                # 25 client components
│       ├── AlertsPanel.tsx         # Multi-rule alert engine display
│       ├── CasualtyTracker.tsx     # Headline-extracted casualty counts
│       ├── ConflictEvents.tsx      # (legacy, unused in page.tsx)
│       ├── CorrelationTimeline.tsx  # Canvas multi-line chart (FIRMS+flights+tension)
│       ├── FlightTracker.tsx       # OpenSky military flight monitor
│       ├── HistoricalComparison.tsx # vs April 2024 Iran-Israel exchange
│       ├── HistoryTimeline.tsx     # (legacy, replaced by CorrelationTimeline)
│       ├── HormuzMonitor.tsx       # Strait of Hormuz threat panel
│       ├── KurdishRhetoric.tsx     # Kurdish signal word tracking
│       ├── LiveFeed.tsx            # Real-time GDELT event stream
│       ├── NewsFeed.tsx            # (legacy, unused in page.tsx)
│       ├── NOTAMs.tsx              # Airspace restriction reports
│       ├── OilPriceTicker.tsx      # BTC + Brent + WTI header ticker
│       ├── OrefAlerts.tsx          # Israel OREF alert banner + sound
│       ├── PredictionMarkets.tsx   # Manifold/Polymarket odds
│       ├── RefreshIndicator.tsx    # Reusable "last updated Xs ago" badge
│       ├── SatelliteMonitor.tsx    # Sentinel-1 SAR monitor
│       ├── SentimentChart.tsx      # Canvas 7-day tone trend chart
│       ├── ShipTracker.tsx         # Maritime intel panel
│       ├── StrikeMap.tsx           # Leaflet map (SSR-disabled) with enriched clusters
│       ├── StrikeTimeline.tsx      # Static + live strike timeline
│       ├── TensionPanel.tsx        # GDELT tension pair scores
│       ├── ThermalIntel.tsx        # Enriched FIRMS cluster display
│       ├── ThreatAnalysis.tsx      # Overall threat assessment
│       └── TurkishMedia.tsx        # Turkish media RSS feed
├── next.config.ts                  # CSP headers, security headers
├── package.json                    # Next.js 16.1.6, React 19, Leaflet, Recharts
└── tsconfig.json
```

---

## Data Flow Architecture

```
External APIs (server-side only)
├── GDELT v2 API ──────────┬── /api/gdelt (tensions, 6 pairs)
│                          ├── /api/livefeed (4 event queries)
│                          ├── /api/hormuz (strait monitoring)
│                          ├── /api/kurdish (rhetoric signals)
│                          ├── /api/casualties (headline extraction)
│                          ├── /api/notams (airspace)
│                          ├── /api/shipping (maritime)
│                          └── /api/sentiment (tone timeline)
├── NASA FIRMS ────────────┬── /api/firms (raw hotspots)
│                          └── /api/firms-enriched (clusters + sites + X)
├── OpenSky Network ───────── /api/flights
├── Yahoo Finance ─────────── /api/oil-price (BTC, Brent, WTI)
├── Manifold Markets ──────── /api/polymarket
├── Polymarket Gamma ──────── /api/polymarket (secondary)
├── Israel OREF ───────────── /api/oref
├── Copernicus ────────────── /api/satellite
├── X/Twitter API v2 ──────── /api/firms-enriched (enrichment)
├── Nominatim ─────────────── /api/firms-enriched (geocoding)
├── RSS Feeds ─────────────── /api/turkish-media
│
└── Internal Cross-API ─────┬── /api/analysis (aggregates gdelt+firms+flights+oref)
                            ├── /api/alerts (evaluates 7 rules across all sources)
                            ├── /api/historical (compares current vs Apr 2024)
                            └── /api/snapshot (records state for correlation)
```

---

## GDELT Rate Limiting (CRITICAL)

GDELT enforces a **5-second rate limit** between requests. All GDELT-dependent routes serialize queries with `5.5s` delays:

```typescript
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < queries.length; i++) {
  if (i > 0) await delay(5500);
  // ... query
}
```

**GDELT-dependent routes:** livefeed (4 queries), gdelt (6 pairs), hormuz (1), kurdish (3), casualties (3), notams (1), shipping (2), sentiment (2). Total: ~22 GDELT queries across all routes with heavy caching (revalidate 1800-3600s).

---

## Security Layer (`app/lib/security.ts`)

Every API route uses these utilities:
- **`safeFetch(url, options, limits)`** — Fetch with timeout (10s default) and response size limit (5MB default)
- **`checkRateLimit(key, maxRequests, windowMs)`** — In-memory rate limiting per endpoint
- **`sanitizeExternalString(str, maxLength)`** — Strip control chars, limit length
- **`escapeHtml(str)`** — XSS prevention for rendered content
- **`safeNumber(val, min, max, fallback)`** — Numeric clamping for external values

CSP headers in `next.config.ts` whitelist only known external domains.

---

## Component Refresh Intervals

| Component | Interval | Source |
|-----------|----------|--------|
| OrefAlerts | 10s | /api/oref |
| AlertsPanel | 30s | /api/alerts |
| FlightTracker | 30s | /api/flights |
| LiveFeed | 2min | /api/livefeed |
| StrikeTimeline | 2min | /api/livefeed |
| ThreatAnalysis | 60s | /api/analysis |
| HistoricalComparison | 2min | /api/historical |
| TurkishMedia | 3min | /api/turkish-media |
| KurdishRhetoric | 3min | /api/kurdish |
| OilPriceTicker | 5min | /api/oil-price |
| CorrelationTimeline | 5min | /api/snapshot |
| ShipTracker | 5min | /api/shipping |
| NOTAMs | 5min | /api/notams |
| ThermalIntel | 15min | /api/firms-enriched |
| StrikeMap | 15min | /api/firms + /api/firms-enriched |
| SentimentChart | load once | /api/sentiment |
| CasualtyTracker | load once | /api/casualties |
| HormuzMonitor | load once | /api/hormuz |
| TensionPanel | load once | /api/gdelt |
| PredictionMarkets | load once | /api/polymarket |
| SatelliteMonitor | load once | /api/satellite |

---

## Layout Architecture (page.tsx)

Responsive 3-tier grid:
- **Mobile (<md):** Single column, scrollable
- **Tablet (md-xl):** 2 columns (4+8 or 8+4)
- **Desktop (xl+):** 3 columns (2+7+3)

```
┌─────────────────────────────────────────────────────────┐
│ HEADER: [pulse] OSINT DASHBOARD | BTC BRENT WTI | v6.0 │
├─────────────────────────────────────────────────────────┤
│ OREF ALERT BANNER (full width)                          │
├──────────┬──────────────────────────┬───────────────────┤
│ LEFT 2   │ CENTER 7                 │ RIGHT 3           │
│          │                          │                   │
│ Alerts   │                          │ LiveFeed (50%)    │
│ Threat   │                          │                   │
│ Apr2024  │      STRIKE MAP          │─────────────────  │
│ Flights  │      (Leaflet)           │ ThermalIntel      │
│ Tension  │                          │ ShipTracker       │
│ Casualty │                          │ HormuzMonitor     │
│ Sentimnt │                          │ TurkishMedia      │
│ Correlat │                          │ NOTAMs            │
│ StrikeT  │                          │ Satellite         │
│ Kurdish  │                          │ PredictionMkts    │
├──────────┴──────────────────────────┴───────────────────┤
│ FOOTER: Sources | Refresh intervals                     │
└─────────────────────────────────────────────────────────┘
```

---

## Environment Variables (Vercel)

| Variable | Purpose |
|----------|---------|
| `FIRMS_MAP_KEY` | NASA FIRMS API key |
| `X_BEARER_TOKEN` | X/Twitter API v2 bearer token |

No other env vars needed — all other APIs are free/public.

---

## Known Sites Database (firms-enriched)

40+ hardcoded military/nuclear/oil/infrastructure sites with lat/lng in `/api/firms-enriched/route.ts`. Used for:
- Proximity matching (75km radius via Haversine)
- Hotspot assessment classification (likely_strike, military_activity, oil_fire, industrial, agricultural)
- Cluster labeling on the map

---

## Alert Rules Engine (`/api/alerts`)

7 rules evaluated every 30 seconds:

1. **TENSION SPIKE** — Any GDELT tension pair > 80
2. **MASS THERMAL ACTIVITY** — FIRMS hotspot count > 50
3. **FLIGHT ANOMALY** — Military/unknown flights > 10
4. **OREF ACTIVE** — Israel OREF has active alerts
5. **CRITICAL THREAT** — Threat analysis returns "critical" or "high"
6. **CASUALTY SURGE** — Total reported casualties > 100 in 72h
7. **MULTI-SIGNAL CONVERGENCE** — 3+ of above rules triggered simultaneously

---

## Static Data

### Strikes (`app/data/strikes.ts`)
22 confirmed strikes from Feb 28 - Mar 6, 2026. Each has:
- Coordinates, date, attacker (US/Israel/Iran/Unknown)
- Target type (nuclear, air_base, missile_base, naval, etc.)
- Confidence level (confirmed/unconfirmed/disputed)
- Source attribution

### April 2024 Baseline (`/api/historical`)
Hardcoded metrics from the April 13-14, 2024 Iran-Israel exchange:
- Pre-attack: tension 72, FIRMS 15, flights 8, tone -4.2
- During: tension 95, FIRMS 180, flights 45, tone -8.7
- Post: tension 65, FIRMS 25, normalization 4 days

---

## Key Patterns for New Features

### Adding a new data source:
1. Create `/api/[name]/route.ts` using `safeFetch`, `checkRateLimit`, `sanitizeExternalString`
2. Add GDELT delay pattern if using GDELT (5.5s between queries)
3. Set `next: { revalidate: N }` for server-side caching
4. Create `/components/[Name].tsx` with `"use client"`, dark theme, `useEffect` fetch pattern
5. Add to `page.tsx` in appropriate column
6. Update CSP `connect-src` in `next.config.ts` if calling new external domain
7. Deploy: `rsync` + `npx vercel --prod`

### Component template:
```tsx
"use client";
import { useEffect, useState } from "react";

export default function NewPanel() {
  const [data, setData] = useState<DataType | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = () => {
      fetch("/api/endpoint")
        .then((r) => r.json())
        .then((d) => { setData(d); setLoading(false); })
        .catch(() => setLoading(false));
    };
    load();
    const interval = setInterval(load, REFRESH_MS);
    return () => clearInterval(interval);
  }, []);

  if (loading) return <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-zinc-600 text-xs">Loading...</div>;

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">TITLE</h3>
        <span className="text-[8px] text-zinc-600">subtitle</span>
      </div>
      {/* content */}
    </div>
  );
}
```

### API route template:
```typescript
import { NextResponse } from "next/server";
import { safeFetch, sanitizeExternalString, checkRateLimit } from "../../lib/security";

export async function GET() {
  const rl = checkRateLimit("endpoint-name", 10, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limited" }, { status: 429 });
  }
  try {
    // ... fetch and process
    return NextResponse.json({ data, timestamp: new Date().toISOString() });
  } catch (error) {
    console.error("Error:", error instanceof Error ? error.message : "Unknown");
    return NextResponse.json({ data: [], error: "API error" });
  }
}
```

---

## Legacy/Unused Components

These exist but are NOT in page.tsx:
- `NewsFeed.tsx` — replaced by LiveFeed
- `ConflictEvents.tsx` — replaced by StrikeTimeline
- `HistoryTimeline.tsx` — replaced by CorrelationTimeline

Safe to delete, but keeping for reference.

---

## Deployment Notes

- **No git needed** — deploy from `/tmp/osint-deploy/` (rsync'd, non-git)
- **Build:** `npx next build` (Turbopack, ~15s)
- **Env vars:** Set in Vercel dashboard, NOT in .env files
- **CSP:** Must add new external domains to `connect-src` in `next.config.ts`
- **GDELT limits:** New GDELT-dependent routes add to total query load. Keep caching aggressive (revalidate 1800+)
- **Snapshot route:** In-memory only, resets on cold start. For persistence, swap to Vercel KV.

---

## Potential Future Additions

- **Vercel KV** for persistent snapshots (correlation timeline survives cold starts)
- **WebSocket/SSE** for true real-time push (currently all polling)
- **User-configurable alert rules** (currently hardcoded thresholds)
- **Dark/light mode toggle** (currently dark-only)
- **Authentication** (currently public)
- **Export/PDF report** generation
- **Telegram/Discord webhook** alerts
- **ACLED conflict data** (route exists, component not wired)
- **Oil tanker AIS tracking** (needs paid API — MarineTraffic/VesselFinder)
