import { NextResponse } from "next/server";
import { safeFetch, sanitizeExternalString, checkRateLimit } from "../../lib/security";

interface OrefAlert {
  id: string;
  title: string;
  threat: string;
  areas: string[];
  timestamp: string;
}

export async function GET() {
  const rl = checkRateLimit("oref", 60, 60000);
  if (!rl.allowed) {
    return NextResponse.json({ alerts: [], error: "Rate limited" }, { status: 429 });
  }

  try {
    // Tzeva Adom community mirror — globally accessible (official OREF is geo-blocked to Israel)
    const res = await safeFetch(
      "https://api.tzevaadom.co.il/notifications",
      {
        headers: { "User-Agent": "OSINT-Dashboard/1.0" },
        cache: "no-store",
      },
      { timeoutMs: 5000, maxBytes: 512 * 1024 },
    );

    if (!res.ok) {
      return NextResponse.json({ alerts: [], active: false, timestamp: new Date().toISOString() });
    }

    const data = await res.json();
    const raw = Array.isArray(data) ? data : [];

    if (raw.length === 0) {
      return NextResponse.json({
        alerts: [],
        active: false,
        source: "OREF via Tzeva Adom",
        timestamp: new Date().toISOString(),
      });
    }

    const alerts: OrefAlert[] = raw.slice(0, 50).map((a: Record<string, unknown>, i: number) => ({
      id: sanitizeExternalString(String(a.notificationId || a.id || i), 30),
      title: sanitizeExternalString(String(a.title || a.threat || "Alert"), 200),
      threat: sanitizeExternalString(String(a.threat || a.category || "Unknown"), 50),
      areas: Array.isArray(a.cities)
        ? (a.cities as string[]).slice(0, 30).map((s) => sanitizeExternalString(String(s), 100))
        : Array.isArray(a.data)
          ? (a.data as string[]).slice(0, 30).map((s) => sanitizeExternalString(String(s), 100))
          : [],
      timestamp: sanitizeExternalString(String(a.date || a.timestamp || ""), 30) || new Date().toISOString(),
    }));

    return NextResponse.json({
      alerts,
      active: alerts.length > 0,
      count: alerts.length,
      source: "OREF via Tzeva Adom",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("OREF error:", error instanceof Error ? error.message : "Unknown");
    return NextResponse.json({ alerts: [], active: false, error: "OREF API unavailable" });
  }
}
