import Link from 'next/link';
import { Show } from '@clerk/nextjs';

const features = [
  { n: '01', title: 'Collects real feedback', text: 'Gathers what customers say about your product on YouTube, Reddit and Google.' },
  { n: '02', title: 'Finds what matters', text: 'AI reads hundreds of comments and pulls out the real pros, cons and requests.' },
  { n: '03', title: 'Clear, shareable reports', text: 'Read the report in your dashboard or receive it as a PDF in your inbox.' },
];

export default function HomePage() {
  return (
    <div className="pb-10">
      {/* Hero */}
      <section className="grid items-center gap-10 py-10 sm:py-16 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-orange-600">Customer feedback, made simple</p>
          <h1 className="font-display mt-4 text-5xl leading-[1.08] text-stone-900 sm:text-6xl">
            Know what your customers <em className="text-orange-600">really</em> think.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-stone-600">
            AFRS_System gathers feedback about your product from across the web and turns it into a calm, clear report — in minutes.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Show when="signed-out">
              <Link href="/sign-up" className="rounded bg-stone-900 px-6 py-3 font-semibold text-white hover:bg-stone-700 transition-colors">
                Get started
              </Link>
              <Link href="/sign-in" className="rounded border border-stone-300 bg-white px-6 py-3 font-semibold text-stone-800 hover:bg-stone-50 transition-colors">
                Sign in
              </Link>
            </Show>
            <Show when="signed-in">
              <Link href="/dashboard" className="rounded bg-stone-900 px-6 py-3 font-semibold text-white hover:bg-stone-700 transition-colors">
                Go to Dashboard →
              </Link>
            </Show>
          </div>
        </div>

        {/* Sample report card */}
        <div className="lg:col-span-2">
          <div className="rounded border border-stone-200 bg-white p-6 shadow-[0_20px_50px_-20px_rgba(28,25,23,0.25)]">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-stone-400">Sample report</p>
            <p className="font-display mt-2 text-2xl text-stone-900">Wireless Earbuds X</p>
            <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-stone-100">
              <span className="w-[62%] bg-orange-500" />
              <span className="w-[24%] bg-stone-300" />
              <span className="w-[14%] bg-stone-800" />
            </div>
            <div className="mt-2 flex justify-between text-xs text-stone-500">
              <span>62% positive</span><span>24% neutral</span><span>14% negative</span>
            </div>
            <div className="mt-5 space-y-2 text-sm">
              <p><span className="font-semibold text-stone-900">Pros:</span> <span className="text-stone-600">long battery, strong bass</span></p>
              <p><span className="font-semibold text-stone-900">Cons:</span> <span className="text-stone-600">loose fit, app bugs</span></p>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="grid gap-px overflow-hidden rounded border border-stone-200 bg-stone-200 md:grid-cols-3">
        {features.map((f) => (
          <div key={f.n} className="bg-white p-7">
            <p className="font-display text-3xl text-orange-600">{f.n}</p>
            <h3 className="mt-3 font-semibold text-stone-900">{f.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">{f.text}</p>
          </div>
        ))}
      </section>

      {/* How it works */}
      <section className="mt-14">
        <h2 className="font-display text-3xl text-stone-900">How it works</h2>
        <ol className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {['Add a product with a few keywords', 'Scrape customer comments', 'Generate the AI report', 'Read it online or in your email'].map((t, i) => (
            <li key={t} className="flex gap-3">
              <span className="grid h-8 w-8 flex-shrink-0 place-items-center rounded-full bg-stone-900 text-sm font-bold text-white">{i + 1}</span>
              <span className="pt-1 text-sm text-stone-700">{t}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
