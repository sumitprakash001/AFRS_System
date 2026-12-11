import Link from 'next/link';

export default function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 group">
      <span className="grid place-items-center h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 shadow-md shadow-purple-300/50 group-hover:scale-105 transition-transform">
        {/* sparkle icon */}
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="currentColor" aria-hidden="true">
          <path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9L12 2z" />
          <path d="M19 14l.9 2.6 2.6.9-2.6.9L19 21l-.9-2.6-2.6-.9 2.6-.9L19 14z" opacity=".8" />
        </svg>
      </span>
      <span className="text-xl font-extrabold tracking-tight">
        <span className="text-gradient">AFRS</span>
        <span className="text-indigo-950">_System</span>
      </span>
    </Link>
  );
}
