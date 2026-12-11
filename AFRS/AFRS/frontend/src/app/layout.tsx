import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ClerkProvider } from '@clerk/nextjs';
import Header from "@/components/ui/Header";
import { Toaster } from 'react-hot-toast'; 

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "AFRS_System",
  description: "AI-Powered Customer Insight Delivery",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider afterSignOutUrl="/">
      <html lang="en">
        <body className={`${inter.variable} font-sans antialiased`}>
          <Header />
          <Toaster position="bottom-center" /> {/* Add Toaster component */}
          <main className="container mx-auto px-4 py-8 sm:py-10">
            {children}
          </main>
        </body>
      </html>
    </ClerkProvider>
  );
}