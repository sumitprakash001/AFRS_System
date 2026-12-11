import Link from 'next/link';
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import Logo from './Logo';

export default function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/60 bg-white/70 backdrop-blur-md shadow-sm print:hidden">
      {/* thin gradient line on top */}
      <div className="h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500" />
      <nav className="container mx-auto flex items-center justify-between px-4 py-3">
        <Logo />
        <div className="flex items-center gap-3">
          <Show when="signed-out">
            <SignInButton mode="modal">
              <button className="rounded-full border border-purple-200 bg-white px-4 py-2 text-sm font-semibold text-purple-700 hover:bg-purple-50 transition-colors">
                Sign In
              </button>
            </SignInButton>
            <SignUpButton mode="modal">
              <button className="rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-purple-300/50 hover:opacity-90 transition-opacity">
                Sign Up
              </button>
            </SignUpButton>
          </Show>
          <Show when="signed-in">
            <Link
              href="/dashboard"
              className="rounded-full bg-gradient-to-r from-indigo-50 to-pink-50 px-4 py-2 text-sm font-semibold text-purple-700 ring-1 ring-purple-200 hover:ring-purple-400 transition"
            >
              Dashboard
            </Link>
            <UserButton />
          </Show>
        </div>
      </nav>
    </header>
  );
}
