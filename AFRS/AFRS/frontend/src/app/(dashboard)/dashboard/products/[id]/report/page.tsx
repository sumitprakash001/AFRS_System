"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useAuth } from '@clerk/nextjs';
import axios from 'axios';
import { getLatestReport, getReport, listReports, ReportResponse, ReportSummary } from '@/lib/api';
import MarkdownText from '@/components/report/MarkdownText';

function formatDate(value?: string | null) {
  if (!value) return '';
  // Backend stores UTC without a timezone marker
  const iso = /[zZ]|[+-]\d\d:\d\d$/.test(value) ? value : `${value}Z`;
  return new Date(iso).toLocaleString();
}

export default function ReportPage() {
  const params = useParams<{ id: string }>();
  const productId = Number(params.id);
  const { getToken, isLoaded } = useAuth();

  const [report, setReport] = useState<ReportResponse | null>(null);
  const [history, setHistory] = useState<ReportSummary[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null); // null = latest
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [refreshTick, setRefreshTick] = useState(0);

  // Load the report (runs on open, when another report is picked, and on each poll)
  useEffect(() => {
    if (!isLoaded) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await getToken();
        if (!token) throw new Error('Not signed in.');
        const data = selectedId
          ? await getReport(productId, selectedId, token)
          : await getLatestReport(productId, token);
        const reports = await listReports(productId, token);
        if (cancelled) return;
        setReport(data);
        setHistory(reports);
        setError(null);
      } catch (err) {
        if (cancelled) return;
        if (axios.isAxiosError(err) && err.response?.data?.detail) {
          setError(String(err.response.data.detail));
        } else {
          setError(err instanceof Error ? err.message : 'Could not load the report.');
        }
        setReport(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [getToken, isLoaded, productId, selectedId, refreshTick]);

  // While the report is being written, check again every 5 seconds
  useEffect(() => {
    if (report?.status !== 'generating') return;
    const timer = setInterval(() => setRefreshTick((t) => t + 1), 5000);
    return () => clearInterval(timer);
  }, [report?.status]);

  const pickReport = (value: string) => {
    setLoading(true);
    setSelectedId(value ? Number(value) : null);
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6 print:hidden">
        <Link href="/dashboard" className="text-sm font-medium text-stone-600 hover:text-orange-600">← Back to Dashboard</Link>
        <div className="flex items-center gap-2">
          {history.length > 1 && (
            <select
              value={selectedId ?? ''}
              onChange={(e) => pickReport(e.target.value)}
              className="rounded border border-stone-300 bg-white px-2 py-1.5 text-sm text-stone-800"
            >
              <option value="">Latest report</option>
              {history.map((h) => (
                <option key={h.id} value={h.id}>
                  #{h.id} – {formatDate(h.created_at)} ({h.status})
                </option>
              ))}
            </select>
          )}
          {report?.status === 'ready' && (
            <button
              onClick={() => window.print()}
              className="rounded bg-stone-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-stone-700"
            >
              Print / Save PDF
            </button>
          )}
        </div>
      </div>

      {loading && <p className="text-stone-500">Loading report...</p>}

      {!loading && error && (
        <div className="rounded border border-stone-200 bg-white p-6 text-stone-700">
          <p className="mb-3">{error}</p>
          <Link href="/dashboard" className="font-medium text-orange-600 hover:underline">Go back to the dashboard</Link>
        </div>
      )}

      {!loading && report && (
        <article className="rounded border border-stone-200 bg-white p-6 sm:p-12 print:border-0">
          <p className="text-center text-xs font-bold uppercase tracking-[0.14em] text-orange-600">AFRS_System Summary Report</p>
          <h1 className="font-display mt-3 text-center text-4xl text-stone-900">{report.product_name}</h1>
          <p className="mt-2 mb-10 text-center text-sm text-stone-500">Generated on: {formatDate(report.created_at)}</p>

          {report.status === 'generating' && (
            <div className="flex items-center justify-center gap-3 py-10 text-stone-600">
              <svg className="animate-spin h-5 w-5 text-orange-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
              </svg>
              The AI is writing this report. It will appear here automatically (usually 1–4 minutes)...
            </div>
          )}

          {report.status === 'failed' && (
            <p className="text-red-600">This report could not be generated: {report.error || 'unknown error'}</p>
          )}

          {report.status === 'ready' && report.sections && Object.entries(report.sections).map(([title, content]) => (
            <section key={title} className="mb-8">
              <h2 className="font-display mb-3 border-b border-stone-200 pb-2 text-2xl text-stone-900">{title}</h2>
              <MarkdownText text={content} />
            </section>
          ))}
        </article>
      )}
    </div>
  );
}
