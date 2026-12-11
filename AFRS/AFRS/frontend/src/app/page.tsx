import Link from 'next/link';
import { Show } from '@clerk/nextjs';

const features = [
  {
    title: 'Collects real feedback',
    text: 'Gathers customer comments about your product from YouTube, Reddit and Google automatically.',
    gradient: 'from-sky-400 to-indigo-500',
    icon: <path d="M4 6h16M4 12h10M4 18h7" strokeLinecap="round" />,
  },
  {
    title: 'AI finds the patterns',
    text: 'Understands thousands of comments and pulls out the real pros, cons and feature requests.',
    gradient: 'from-purple-500 to-fuchsia-500',
    icon: <path d="M12 3v3m0 12v3m9-9h-3M6 12H3m14.5-6.5-2 2m-7 7-2 2m11 0-2-2m-7-7-2-2M12 8a4 4 0 100 8 4 4 0 000-8z" strokeLinecap="round" />,
  },
  {
    title: 'Clear reports, anywhere',
    text: 'Read the report on the website or get it as a PDF in your inbox, ready to share.',
    gradient: 'from-pink-500 to-orange-400',
    icon: <path d="M7 3h7l5 5v13H7V3zm7 0v5h5M10 13h6M10 17h6" strokeLinecap="round" strokeLinejoin="round" />,
  },
];

const steps = [
  { n: 1, title: 'Add a product', text: 'Type the product name and a few keywords.' },
  { n: 2, title: 'Scrape data', text: 'We collect what customers are saying.' },
  { n: 3, title: 'Generate report', text: 'AI writes the summary, pros and cons.' },
  { n: 4, title: 'Read & share', text: 'View it online or open it from your email.' },
];

export default function HomePage() {
  return (
    <div className="space-y-20 pb-10">
      {/* Hero */}
      <section className="relative text-center pt-8 sm:pt-14">
        <div className="absolute inset-x-0 -top-10 -z-10 mx-auto h-72 max-w-3xl rounded-full bg-gradient-to-r from-indigo-300 via-purple-300 to-pink-300 opacity-40 blur-3xl" />
        <span className="inline-flex items-center gap-2 rounded-full bg-white/80 px-4 py-1.5 text-sm font-medium text-purple-700 ring-1 ring-purple-200 shadow-sm">
          <span className="h-2 w-2 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 animate-pulse" />
          AI-powered customer feedback analysis
        </span>
        <h1 className="mt-6 text-4xl sm:text-6xl font-extrabold tracking-tight text-indigo-950 leading-tight">
          Turn customer feedback into
          <br className="hidden sm:block" /> <span className="text-gradient">clear insights</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-indigo-900/70">
          AFRS_System reads what people say about your product across the web and turns it into an easy report
          — in minutes, not days.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Show when="signed-out">
            <Link href="/sign-up" className="rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 px-7 py-3 font-semibold text-white shadow-lg shadow-purple-300/60 hover:scale-[1.03] transition-transform">
              Get started free
            </Link>
            <Link href="/sign-in" className="rounded-full bg-white px-7 py-3 font-semibold text-purple-700 ring-1 ring-purple-200 hover:ring-purple-400 transition">
              Sign in
            </Link>
          </Show>
          <Show when="signed-in">
            <Link href="/dashboard" className="rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 px-7 py-3 font-semibold text-white shadow-lg shadow-purple-300/60 hover:scale-[1.03] transition-transform">
              Go to Dashboard →
            </Link>
          </Show>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-2 text-sm">
          <span className="text-indigo-900/60">Sources:</span>
          {['YouTube', 'Reddit', 'Google'].map((s) => (
            <span key={s} className="rounded-full bg-white/80 px-3 py-1 font-medium text-indigo-900 ring-1 ring-indigo-100">{s}</span>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="grid gap-6 md:grid-cols-3">
        {features.map((f) => (
          <div key={f.title} className="group rounded-2xl bg-white/80 p-6 shadow-lg shadow-purple-100 ring-1 ring-white backdrop-blur hover:-translate-y-1 transition-transform">
            <div className={`grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br ${f.gradient} shadow-md`}>
              <svg viewBox="0 0 24 24" className="h-6 w-6 text-white" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">{f.icon}</svg>
            </div>
            <h3 className="mt-4 text-lg font-bold text-indigo-950">{f.title}</h3>
            <p className="mt-2 text-indigo-900/70">{f.text}</p>
          </div>
        ))}
      </section>

      {/* How it works */}
      <section>
        <h2 className="text-center text-3xl font-extrabold text-indigo-950">How it <span className="text-gradient">works</span></h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s) => (
            <div key={s.n} className="rounded-2xl bg-white/70 p-5 ring-1 ring-white shadow-md shadow-indigo-100">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 text-lg font-bold text-white">
                {s.n}
              </span>
              <h3 className="mt-3 font-bold text-indigo-950">{s.title}</h3>
              <p className="mt-1 text-sm text-indigo-900/70">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Call to action */}
      <section className="rounded-3xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 p-10 text-center text-white shadow-xl shadow-purple-200">
        <h2 className="text-3xl font-extrabold">Ready to hear your customers?</h2>
        <p className="mt-2 text-white/85">Add your first product and get a report in a few minutes.</p>
        <div className="mt-6">
          <Show when="signed-out">
            <Link href="/sign-up" className="inline-block rounded-full bg-white px-7 py-3 font-semibold text-purple-700 hover:bg-purple-50 transition-colors">
              Create free account
            </Link>
          </Show>
          <Show when="signed-in">
            <Link href="/dashboard" className="inline-block rounded-full bg-white px-7 py-3 font-semibold text-purple-700 hover:bg-purple-50 transition-colors">
              Open Dashboard
            </Link>
          </Show>
        </div>
      </section>
    </div>
  );
}
