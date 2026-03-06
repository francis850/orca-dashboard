"use client";

import { useEffect, useState } from "react";

interface RhetoricEvent {
  title: string;
  url: string;
  source: string;
  date: string;
  tone: number;
  matchedKeywords: string[];
  signal: "pro_autonomy" | "anti_turkey" | "pro_turkey" | "escalation" | "neutral";
}

interface KurdishData {
  events: RhetoricEvent[];
  count: number;
  signalCounts: Record<string, number>;
  topKeywords: { word: string; count: number }[];
  direction: string;
}

const signalColors: Record<string, { bg: string; text: string; label: string }> = {
  pro_autonomy: { bg: "bg-green-900/40", text: "text-green-400", label: "PRO-AUTONOMY" },
  anti_turkey: { bg: "bg-orange-900/40", text: "text-orange-400", label: "ANTI-TURKEY" },
  pro_turkey: { bg: "bg-blue-900/40", text: "text-blue-400", label: "PRO-TURKEY" },
  escalation: { bg: "bg-red-900/40", text: "text-red-400", label: "ESCALATION" },
  neutral: { bg: "bg-zinc-800/40", text: "text-zinc-500", label: "NEUTRAL" },
};

const directionColors: Record<string, string> = {
  "pro-Kurdish shift": "text-green-400",
  "pro-Turkey shift": "text-blue-400",
  "mixed signals": "text-yellow-400",
  "unavailable": "text-zinc-600",
};

export default function KurdishRhetoric() {
  const [data, setData] = useState<KurdishData | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"feed" | "keywords">("feed");

  useEffect(() => {
    fetch("/api/kurdish")
      .then((r) => r.json())
      .then((d) => { setData(d); setLoading(false); })
      .catch(() => setLoading(false));

    const interval = setInterval(() => {
      fetch("/api/kurdish")
        .then((r) => r.json())
        .then((d) => setData(d))
        .catch(() => {});
    }, 3 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const hours = Math.floor(diff / 3600000);
    if (hours < 1) return `${Math.floor(diff / 60000)}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  if (loading) return <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-zinc-600 text-xs">Loading Kurdish rhetoric monitor...</div>;
  if (!data) return null;

  const sc = data.signalCounts;
  const total = Object.values(sc).reduce((a, b) => a + b, 0) || 1;

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 flex flex-col h-full">
      <div className="flex justify-between items-center mb-2">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Kurdish Rhetoric</h3>
          <span className={`text-[8px] font-bold ${directionColors[data.direction] || "text-zinc-500"}`}>
            {data.direction.toUpperCase()}
          </span>
        </div>
        <span className="text-[8px] text-zinc-600">{data.count} articles / 72h</span>
      </div>

      {/* Signal distribution bar */}
      <div className="flex h-2 rounded-full overflow-hidden mb-2 bg-zinc-800">
        {sc.pro_autonomy > 0 && <div className="bg-green-500 transition-all" style={{ width: `${(sc.pro_autonomy / total) * 100}%` }} />}
        {sc.escalation > 0 && <div className="bg-red-500 transition-all" style={{ width: `${(sc.escalation / total) * 100}%` }} />}
        {sc.anti_turkey > 0 && <div className="bg-orange-500 transition-all" style={{ width: `${(sc.anti_turkey / total) * 100}%` }} />}
        {sc.pro_turkey > 0 && <div className="bg-blue-500 transition-all" style={{ width: `${(sc.pro_turkey / total) * 100}%` }} />}
        {sc.neutral > 0 && <div className="bg-zinc-600 transition-all" style={{ width: `${(sc.neutral / total) * 100}%` }} />}
      </div>
      <div className="flex gap-2 text-[7px] text-zinc-500 mb-2">
        <span className="text-green-500">{sc.pro_autonomy} auto</span>
        <span className="text-red-500">{sc.escalation} esc</span>
        <span className="text-orange-500">{sc.anti_turkey} anti-TR</span>
        <span className="text-blue-500">{sc.pro_turkey} pro-TR</span>
        <span>{sc.neutral} neut</span>
      </div>

      {/* Tab switcher */}
      <div className="flex gap-1 mb-2">
        {(["feed", "keywords"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`text-[9px] px-2 py-0.5 rounded ${tab === t ? "bg-zinc-700 text-zinc-200" : "text-zinc-600 hover:text-zinc-400"}`}
          >
            {t === "feed" ? "Articles" : "Tracked Words"}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto min-h-0">
        {tab === "feed" ? (
          <div className="space-y-1.5">
            {data.events.slice(0, 20).map((e, i) => {
              const s = signalColors[e.signal] || signalColors.neutral;
              return (
                <a
                  key={i}
                  href={e.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`block rounded px-1.5 py-1 ${s.bg} hover:brightness-125 transition-all`}
                >
                  <div className="text-[10px] text-zinc-300 line-clamp-2 leading-tight">{e.title}</div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className={`text-[7px] font-bold ${s.text}`}>{s.label}</span>
                    <span className="text-[7px] text-zinc-600">{e.source}</span>
                    <span className="text-[7px] text-zinc-700">{timeAgo(e.date)}</span>
                    {e.matchedKeywords.length > 0 && (
                      <span className="text-[7px] text-yellow-600 truncate max-w-[100px]">
                        {e.matchedKeywords.join(", ")}
                      </span>
                    )}
                  </div>
                </a>
              );
            })}
          </div>
        ) : (
          <div className="space-y-1">
            <div className="text-[8px] text-zinc-500 mb-1">Signal words detected in US political coverage:</div>
            {data.topKeywords.map((kw, i) => {
              // Color based on which category the word belongs to
              let color = "text-zinc-400";
              if (["autonomy", "self-determination", "self-govern", "independent", "sovereignty", "right to", "freedom fighters", "ally", "allies", "partner", "democratic", "justified", "legitimate"].includes(kw.word)) color = "text-green-400";
              else if (["no-fly zone", "safe zone", "arm the kurds", "weapons to", "military aid", "intervention", "recognize kurdistan"].includes(kw.word)) color = "text-red-400";
              else if (["condemn turkey", "sanction turkey", "turkish aggression", "war crime", "ethnic cleansing"].includes(kw.word)) color = "text-orange-400";
              else if (["turkey ally", "nato partner", "turkish cooperation", "territorial integrity", "pkk terrorist"].includes(kw.word)) color = "text-blue-400";

              const maxCount = data.topKeywords[0]?.count || 1;
              return (
                <div key={i} className="flex items-center gap-2">
                  <span className={`text-[10px] font-mono w-20 truncate ${color}`}>{kw.word}</span>
                  <div className="flex-1 bg-zinc-800 rounded-full h-1.5">
                    <div className={`h-1.5 rounded-full ${color.replace("text-", "bg-")}`} style={{ width: `${(kw.count / maxCount) * 100}%` }} />
                  </div>
                  <span className="text-[8px] text-zinc-600 w-4 text-right">{kw.count}</span>
                </div>
              );
            })}
            {data.topKeywords.length === 0 && (
              <div className="text-[9px] text-zinc-600">No signal words detected in current coverage</div>
            )}
          </div>
        )}
      </div>

      <div className="text-[7px] text-zinc-700 mt-1.5">
        Tracking: autonomy, justified, self-determination, arm kurds, no-fly zone, sanctions + 20 more
      </div>
    </div>
  );
}
