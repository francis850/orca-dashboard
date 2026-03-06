"use client";

import { useEffect, useState } from "react";

interface NewsItem {
  title: string;
  url: string;
  source: string;
  date: string;
  category: string;
  tone: number;
}

const CAT_COLORS: Record<string, string> = {
  sighting: "text-purple-400 bg-purple-900/30",
  conservation: "text-green-400 bg-green-900/30",
  salmon: "text-orange-400 bg-orange-900/30",
  policy: "text-blue-400 bg-blue-900/30",
  research: "text-cyan-400 bg-cyan-900/30",
  incident: "text-red-400 bg-red-900/30",
  general: "text-zinc-400 bg-zinc-800/30",
};

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const hrs = Math.floor(diff / 3600000);
  if (hrs < 1) return "< 1h";
  if (hrs < 24) return `${hrs}h`;
  return `${Math.floor(hrs / 24)}d`;
}

export default function NewsFeed() {
  const [articles, setArticles] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/news")
      .then(r => r.json())
      .then(d => { setArticles(d.articles || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  if (loading) return <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-zinc-600 text-xs">Loading news...</div>;

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Orca &amp; Salmon News</h3>
        <span className="text-[8px] text-zinc-600">{articles.length} articles</span>
      </div>

      <div className="space-y-1 max-h-48 overflow-y-auto">
        {articles.length === 0 && <div className="text-[9px] text-zinc-600">No recent articles found</div>}
        {articles.map((a, i) => (
          <a key={i} href={a.url} target="_blank" rel="noopener noreferrer" className="block bg-black/30 rounded px-2 py-1 hover:bg-zinc-800/50">
            <div className="flex items-center gap-1.5">
              <span className={`text-[6px] px-1 rounded ${CAT_COLORS[a.category] || CAT_COLORS.general}`}>{a.category}</span>
              <span className="text-[7px] text-zinc-600 ml-auto">{timeAgo(a.date)}</span>
            </div>
            <div className="text-[9px] text-zinc-300 line-clamp-2 mt-0.5">{a.title}</div>
            <div className="text-[7px] text-zinc-600 mt-0.5">{a.source}</div>
          </a>
        ))}
      </div>

      <div className="text-[6px] text-zinc-700 mt-1.5">GDELT | Orca, salmon, conservation, and policy news | 7-day window</div>
    </div>
  );
}
