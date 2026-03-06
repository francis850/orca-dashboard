"use client";

import { useEffect, useState } from "react";

interface Props {
  lastUpdated: Date | null;
  interval: number; // expected refresh interval in ms
}

export default function RefreshIndicator({ lastUpdated, interval }: Props) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (!lastUpdated) return <span className="text-[7px] text-zinc-700">...</span>;

  const elapsed = now - lastUpdated.getTime();
  const secs = Math.floor(elapsed / 1000);
  const label = secs < 60 ? `${secs}s` : `${Math.floor(secs / 60)}m`;

  const dotColor = elapsed < interval ? "bg-green-500" : elapsed < interval * 2 ? "bg-yellow-500" : "bg-red-500";

  return (
    <span className="inline-flex items-center gap-0.5 text-[7px] text-zinc-600">
      <span className={`w-1 h-1 rounded-full ${dotColor}`} />
      {label}
    </span>
  );
}
