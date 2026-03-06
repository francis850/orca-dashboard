"use client";

import { useEffect, useState } from "react";

interface TelegramPost {
  channel: string;
  channelName: string;
  text: string;
  date: string;
  url: string;
  hasMedia: boolean;
  relevanceScore: number;
}

function timeAgo(dateStr: string): string {
  if (!dateStr) return "";
  try {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "now";
    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h`;
    return `${Math.floor(hrs / 24)}d`;
  } catch { return ""; }
}

export default function TelegramFeed() {
  const [posts, setPosts] = useState<TelegramPost[]>([]);
  const [totalScanned, setTotalScanned] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = () => {
      fetch("/api/telegram-monitor")
        .then((r) => r.json())
        .then((d) => { setPosts(d.posts || []); setTotalScanned(d.totalScanned || 0); setLoading(false); })
        .catch(() => setLoading(false));
    };
    load();
    const interval = setInterval(load, 3 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  if (loading) return <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-zinc-600 text-xs">Scanning Telegram...</div>;

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{"\u2709"} Telegram OSINT</h3>
        <span className="text-[8px] text-zinc-600">{posts.length} relevant / {totalScanned} scanned</span>
      </div>
      <div className="space-y-1 max-h-48 overflow-y-auto">
        {posts.length === 0 && <div className="text-[9px] text-zinc-600">No conflict-relevant posts detected</div>}
        {posts.map((p, i) => (
          <a key={i} href={p.url} target="_blank" rel="noopener noreferrer" className="block bg-zinc-800/50 rounded px-1.5 py-1 hover:bg-zinc-800">
            <div className="flex items-center gap-1.5">
              <span className="text-[7px] text-blue-400 bg-blue-900/30 px-1 rounded">{p.channelName}</span>
              {p.hasMedia && <span className="text-[7px] text-zinc-500">{"\uD83D\uDCF7"}</span>}
              <span className="text-[7px] text-zinc-600 ml-auto">{timeAgo(p.date)}</span>
              <span className="flex gap-0.5">
                {Array.from({ length: Math.min(p.relevanceScore, 4) }).map((_, j) => (
                  <span key={j} className="w-1 h-1 rounded-full bg-red-500" />
                ))}
              </span>
            </div>
            <div className="text-[9px] text-zinc-400 line-clamp-2 mt-0.5">{p.text}</div>
          </a>
        ))}
      </div>
      <div className="text-[6px] text-zinc-700 mt-1.5">8 OSINT channels | Conflict keywords filtered | 3min refresh</div>
    </div>
  );
}
