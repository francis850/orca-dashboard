import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  headers: async () => [
    {
      source: "/(.*)",
      headers: [
        // Prevent clickjacking
        { key: "X-Frame-Options", value: "DENY" },
        // Prevent MIME sniffing
        { key: "X-Content-Type-Options", value: "nosniff" },
        // XSS protection (legacy browsers)
        { key: "X-XSS-Protection", value: "1; mode=block" },
        // Referrer policy - don't leak URLs to external sites
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        // Permissions policy - disable unnecessary APIs
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
        // CSP: allow self, inline styles (Tailwind/Leaflet need them), CARTO tiles, and data sources
        {
          key: "Content-Security-Policy",
          value: [
            "default-src 'self'",
            "script-src 'self' 'unsafe-eval' 'unsafe-inline'", // Next.js requires unsafe-eval in dev
            "style-src 'self' 'unsafe-inline' https://unpkg.com", // Leaflet CSS
            "img-src 'self' data: blob: https://*.basemaps.cartocdn.com https://*.openstreetmap.org",
            "font-src 'self'",
            "connect-src 'self' https://firms.modaps.eosdis.nasa.gov https://api.gdeltproject.org https://gamma-api.polymarket.com https://www.aljazeera.com https://rss.nytimes.com https://feeds.bbci.co.uk https://www.iranintl.com https://api.tzevaadom.co.il https://api.acleddata.com https://opensky-network.org https://catalogue.dataspace.copernicus.eu https://api.manifold.markets https://query1.finance.yahoo.com https://query2.finance.yahoo.com https://www.dailysabah.com https://www.trtworld.com https://www.aa.com.tr https://t.me https://api.congress.gov",
            "frame-ancestors 'none'",
            "base-uri 'self'",
            "form-action 'self'",
          ].join("; "),
        },
      ],
    },
  ],
};

export default nextConfig;
