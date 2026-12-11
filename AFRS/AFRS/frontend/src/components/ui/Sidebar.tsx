"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UserButton, useUser } from '@clerk/nextjs';
import Logo from './Logo';

const nav = [
  {
    href: '/dashboard',
    label: 'Dashboard',
    icon: <path d="M3 12l9-8 9 8M5 10v10h5v-6h4v6h5V10" strokeLinecap="round" strokeLinejoin="round" />,
    active: (p: string) => p.startsWith('/dashboard'),
  },
  {
    href: '/',
    label: 'Home page',
    icon: <path d="M12 3a9 9 0 100 18 9 9 0 000-18zm0 0c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9m0-18C9.5 5.5 8.5 8.5 8.5 12s1 6.5 3.5 9M3.5 9h17M3.5 15h17" strokeLinecap="round" />,
    active: () => false,
  },
];

export default function Sidebar() {
  const pathname = usePathname() || '';
  const { user } = useUser();
  const name = user?.fullName || user?.firstName || user?.primaryEmailAddress?.emailAddress || 'Signed in';
  const email = user?.primaryEmailAddress?.emailAddress;

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-slate-900 lg:flex print:hidden">
        <div className="px-5 py-5 border-b border-slate-800">
          <Logo />
        </div>
        <nav className="flex-1 space-y-1 px-3 py-5">
          <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Menu</p>
          {nav.map((item) => {
            const isActive = item.active(pathname);
            return (
              <Link
                key={item.label}
                href={item.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive ? 'bg-indigo-500 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">{item.icon}</svg>
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-3 border-t border-slate-800 px-5 py-4">
          <UserButton />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-white">{name}</p>
            {email && email !== name && <p className="truncate text-xs text-slate-400">{email}</p>}
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between bg-slate-900 px-4 py-3 lg:hidden print:hidden">
        <Logo />
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="text-sm font-medium text-slate-200">Dashboard</Link>
          <UserButton />
        </div>
      </header>
    </>
  );
}
