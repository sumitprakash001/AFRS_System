"use client";

import { useEffect, useState } from 'react';
import { useAuth } from '@clerk/nextjs';
import { getStats, StatsResponse } from '@/lib/api';

function timeAgo(value?: string | null) {
  if (!value) return 'none yet';
  const iso = /[zZ]|[+-]\d\d:\d\d$/.test(value) ? value : `${value}Z`;
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'last: just now';
  if (mins < 60) return `last: ${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `last: ${hours} h ago`;
  return `last: ${new Date(iso).toLocaleDateString()}`;
}

export default function StatsRow({ refreshTrigger }: { refreshTrigger: number }) {
  const { getToken, isLoaded } = useAuth();
  const [stats, setStats] = useState<StatsResponse | null>(null);

  useEffect(() => {
    if (!isLoaded) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await getToken();
        if (!token) return;
        const data = await getStats(token);
        if (!cancelled) setStats(data);
      } catch (err) {
        console.error('Could not load stats', err);
      }
    })();
    return () => { cancelled = true; };
  }, [getToken, isLoaded, refreshTrigger]);

  const fmt = (n: number | null | undefined) => (n === null || n === undefined ? '—' : n.toLocaleString());

  const cards = [
    { label: 'Products', value: fmt(stats?.products), note: 'being tracked' },
    { label: 'Comments collected', value: fmt(stats?.comments), note: stats?.comments === null ? 'database not reachable' : 'across all products' },
    { label: 'Reports generated', value: fmt(stats?.reports), note: timeAgo(stats?.last_report_at) },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {cards.map((c) => (
        <div key={c.label} className="rounded border border-stone-200 bg-white px-5 py-4">
          <p className="text-sm text-stone-500">{c.label}</p>
          <p className={`font-display mt-1 text-3xl text-stone-900 ${stats ? '' : 'animate-pulse text-stone-300'}`}>{stats ? c.value : '0'}</p>
          <p className="mt-1 text-xs text-orange-600">{c.note}</p>
        </div>
      ))}
    </div>
  );
}
