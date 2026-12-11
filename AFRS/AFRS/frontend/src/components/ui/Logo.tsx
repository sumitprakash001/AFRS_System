import Link from 'next/link';

export default function Logo({ dark = true }: { dark?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-500 text-white">
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
          <path d="M4 19V9m5 10V5m5 14v-7m5 7V8" strokeLinecap="round" />
        </svg>
      </span>
      <span className={`text-lg font-bold tracking-tight ${dark ? 'text-white' : 'text-slate-900'}`}>
        AFRS<span className="text-indigo-400">_System</span>
      </span>
    </Link>
  );
}
