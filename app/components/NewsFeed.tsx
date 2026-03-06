"use client";

import { useEffect, useState } from "react";

interface NewsItem {
  title: string;
  url: string;
  source: string;
  published: string;
  category: string;
}

const CATEGORY_COLORS: Record<string, string> = {
  strike: "bg-red-900/50 text-red-400 border-red-800",
  diplomatic: "bg-blue-900/50 text-blue-400 border-blue-800",
  kurdish: "bg-amber-900/50 text-amber-400 border-amber-800",
  nuclear: "bg-purple-900/50 text-purple-400 border-purple-800",
  humanitarian: "bg-emerald-900/50 text-emerald-400 border-emerald-800",
  general: "bg-zinc-800/50 text-zinc-400 border-zinc-700",
};

export default function NewsFeed() {
  const [articles, setArticles] = useState<NewsItem[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);

  const fetchNews = () => {
    fetch("/api/news")
      .then((r) => r.json())
      .then((d) => {
        setArticles(d.articles || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    fetchNews();
    const interval = setInterval(fetchNews, 5 * 60 * 1000); // Refresh every 5 min
    return () => clearInterval(interval);
  }, []);

  const filtered = filter === "all" ? articles : articles.filter((a) => a.category === filter);
  const categories = ["all", "strike", "diplomatic", "kurdish", "nuclear", "humanitarian"];

  const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h`;
    return `${Math.floor(hours / 24)}d`;
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 flex flex-col h-full">
      <div className="flex justify-between items-center mb-3">
        <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">Live Feed</h3>
        <span className="text-[10px] text-zinc-600">{articles.length} articles | auto-refresh 5m</span>
      </div>

      {/* Category filters */}
      <div className="flex gap-1 mb-3 flex-wrap">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setFilter(cat)}
            className={`px-2 py-0.5 rounded text-[10px] uppercase tracking-wider border transition-colors ${
              filter === cat
                ? "bg-zinc-700 text-white border-zinc-600"
                : "bg-zinc-900 text-zinc-500 border-zinc-800 hover:border-zinc-700"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Articles */}
      <div className="flex-1 overflow-y-auto space-y-2 min-h-0">
        {loading ? (
          <div className="text-zinc-600 text-xs">Loading feeds...</div>
        ) : filtered.length === 0 ? (
          <div className="text-zinc-600 text-xs">No articles matching filter</div>
        ) : (
          filtered.map((article, i) => (
            <a
              key={i}
              href={article.url}
              target="_blank"
              rel="noopener noreferrer"
              className="block p-2 rounded border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800/50 transition-colors"
            >
              <div className="flex items-start gap-2">
                <span className={`px-1.5 py-0.5 rounded text-[9px] uppercase tracking-wider border shrink-0 mt-0.5 ${CATEGORY_COLORS[article.category] || CATEGORY_COLORS.general}`}>
                  {article.category}
                </span>
                <div className="min-w-0">
                  <div className="text-xs text-zinc-200 leading-snug line-clamp-2">{article.title}</div>
                  <div className="text-[10px] text-zinc-600 mt-0.5">
                    {article.source} &middot; {timeAgo(article.published)}
                  </div>
                </div>
              </div>
            </a>
          ))
        )}
      </div>
    </div>
  );
}
