import Link from 'next/link';
import { Show } from '@clerk/nextjs';

const features = [
  {
    title: 'Collects real feedback',
    text: 'Gathers customer comments about your product from YouTube, Reddit and Google.',
    icon: <path d="M4 6h16M4 12h10M4 18h7" strokeLinecap="round" />,
  },
  {
    title: 'AI analysis',
    text: 'Finds the main pros, cons and feature requests in hundreds of comments.',
    icon: <path d="M9 3H5a2 2 0 00-2 2v4m6-6h6m-6 0v18m6-18h4a2 2 0 012 2v4m-6-6v18m0 0h4a2 2 0 002-2v-4m-6 6H9m0 0H5a2 2 0 01-2-2v-4m0-6v6m18-6v6" strokeLinecap="round" />,
  },
  {
    title: 'Reports online and by email',
    text: 'Read the report in your dashboard or get it as a PDF in your inbox.',
    icon: <path d="M7 3h7l5 5v13H7V3zm7 0v5h5M10 13h6M10 17h6" strokeLinecap="round" strokeLinejoin="round" />,
  },
];

export default function HomePage() {
  return (
    <div className="mx-auto max-w-5xl space-y-12 pb-8">
      {/* Hero */}
      <section className="overflow-hidden rounded-2xl bg-slate-900 px-6 py-14 text-center sm:px-12 sm:py-20">
        <p className="inline-block rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-indigo-300">
          Customer feedback analysis
        </p>
        <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Understand what customers really think about your product
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-300">
          AFRS_System collects feedback from across the web and turns it into a clear AI report in minutes.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Show when="signed-out">
            <Link href="/sign-up" className="rounded-lg bg-indigo-500 px-6 py-3 font-semibold text-white hover:bg-indigo-400 transition-colors">
              Get started
            </Link>
            <Link href="/sign-in" className="rounded-lg border border-slate-600 px-6 py-3 font-semibold text-slate-200 hover:bg-slate-800 transition-colors">
              Sign in
            </Link>
          </Show>
          <Show when="signed-in">
            <Link href="/dashboard" className="rounded-lg bg-indigo-500 px-6 py-3 font-semibold text-white hover:bg-indigo-400 transition-colors">
              Go to Dashboard
            </Link>
          </Show>
        </div>
      </section>

      {/* Features */}
      <section className="grid gap-5 md:grid-cols-3">
        {features.map((f) => (
          <div key={f.title} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-indigo-50 text-indigo-600">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">{f.icon}</svg>
            </span>
            <h3 className="mt-4 font-semibold text-slate-900">{f.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{f.text}</p>
          </div>
        ))}
      </section>

      {/* How it works */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-bold text-slate-900">How it works</h2>
        <ol className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {['Add a product with a few keywords', 'Scrape customer comments', 'Generate the AI report', 'View it online or in your email'].map((t, i) => (
            <li key={t} className="flex gap-3">
              <span className="grid h-7 w-7 flex-shrink-0 place-items-center rounded-full bg-slate-900 text-sm font-bold text-white">{i + 1}</span>
              <span className="text-sm text-slate-700">{t}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
