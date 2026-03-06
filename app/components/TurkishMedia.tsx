"use client";

import { useEffect, useState } from "react";

interface Article {
  title: string;
  url: string;
  source: string;
  pubDate: string;
  relevanceScore: number;
}

const SOURCE_COLORS: Record<string, string> = {
  "Daily Sabah": "bg-blue-900/50 text-blue-400",
  "TRT World": "bg-orange-900/50 text-orange-400",
  "Anadolu Agency": "bg-green-900/50 text-green-400",
};

function timeAgo(dateStr: string): string {
  if (!dateStr) return "";
  try {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h`;
    return `${Math.floor(hrs / 24)}d`;
  } catch {
    return "";
  }
}

export default function TurkishMedia() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = () => {
      fetch("/api/turkish-media")
        .then((r) => r.json())
        .then((d) => { setArticles(d.articles || []); setLoading(false); })
        .catch(() => setLoading(false));
    };
    load();
    const interval = setInterval(load, 3 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  if (loading) return <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-zinc-600 text-xs">Loading Turkish media...</div>;

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Turkish Media</h3>
        <span className="text-[8px] text-zinc-600">{articles.length} articles</span>
      </div>
      <div className="space-y-1 max-h-48 overflow-y-auto">
        {articles.length === 0 && <div className="text-[9px] text-zinc-600">No relevant articles found</div>}
        {articles.map((a, i) => (
          <a key={i} href={a.url} target="_blank" rel="noopener noreferrer" className="block bg-zinc-800/50 rounded px-1.5 py-1 hover:bg-zinc-800">
            <div className="flex items-center gap-1.5">
              <span className={`text-[7px] px-1 rounded ${SOURCE_COLORS[a.source] || "bg-zinc-800 text-zinc-500"}`}>{a.source.split(" ")[0]}</span>
              <span className="text-[7px] text-zinc-600">{timeAgo(a.pubDate)}</span>
              <span className="ml-auto flex gap-0.5">
                {Array.from({ length: Math.min(a.relevanceScore, 5) }).map((_, j) => (
                  <span key={j} className="w-1 h-1 rounded-full bg-amber-500" />
                ))}
              </span>
            </div>
            <div className="text-[9px] text-zinc-400 line-clamp-1 mt-0.5">{a.title}</div>
          </a>
        ))}
      </div>
      <div className="text-[6px] text-zinc-700 mt-1.5">Daily Sabah | TRT World | Anadolu Agency</div>
    </div>
  );
}
