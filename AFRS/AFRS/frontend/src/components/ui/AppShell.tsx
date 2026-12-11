"use client";

import { usePathname } from 'next/navigation';
import Header from './Header';

// Public pages get the top header; dashboard pages use their own sidebar layout.
export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname?.startsWith('/dashboard')) {
    return <>{children}</>;
  }
  return (
    <>
      <Header />
      <main className="container mx-auto px-4 py-10">{children}</main>
    </>
  );
}
