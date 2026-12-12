"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import Logo from './Logo';

const links = [
  { href: '/dashboard', label: 'Dashboard', active: (p: string) => p.startsWith('/dashboard') },
  { href: '/', label: 'Home', active: (p: string) => p === '/' },
];

export default function Header() {
  const pathname = usePathname() || '/';

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200 bg-[#faf7f2]/95 backdrop-blur print:hidden">
      <nav className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-5 sm:px-8">
        <Logo />

        <Show when="signed-in">
          <div className="hidden h-full items-center gap-1 sm:flex">
            {links.map((l) => {
              const on = l.active(pathname);
              return (
                <Link
                  key={l.label}
                  href={l.href}
                  className={`flex h-full items-center border-b-2 px-3 text-sm transition-colors ${
                    on ? 'border-orange-600 font-semibold text-stone-900' : 'border-transparent text-stone-500 hover:text-stone-900'
                  }`}
                >
                  {l.label}
                </Link>
              );
            })}
          </div>
        </Show>

        <div className="ml-auto flex items-center gap-3">
          <Show when="signed-out">
            <SignInButton mode="modal">
              <button className="px-3 py-2 text-sm font-medium text-stone-700 hover:text-stone-900">Sign in</button>
            </SignInButton>
            <SignUpButton mode="modal">
              <button className="rounded bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-700 transition-colors">
                Get started
              </button>
            </SignUpButton>
          </Show>
          <Show when="signed-in">
            <Link href="/dashboard" className="text-sm font-medium text-stone-700 sm:hidden">Dashboard</Link>
            <UserButton />
          </Show>
        </div>
      </nav>
    </header>
  );
}
