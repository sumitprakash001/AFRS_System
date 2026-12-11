"use client";

import { useState } from 'react';
import { useUser } from '@clerk/nextjs';
import AddProductForm from '@/components/dashboard/AddProductForm';
import ProductList from '@/components/dashboard/ProductList';

export default function DashboardPage() {
  const { user, isLoaded } = useUser();
  const [refreshKey, setRefreshKey] = useState(0);

  const handleRefreshNeeded = () => {
    // Increment key to trigger useEffect in ProductList
    setRefreshKey(prevKey => prevKey + 1);
  };

  if (!isLoaded) {
    return (
      <div className="flex items-center justify-center py-24 text-purple-700">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-purple-300 border-t-purple-600 mr-3" />
        Loading your dashboard...
      </div>
    );
  }

  const name = user ? (user.firstName || user.emailAddresses[0]?.emailAddress) : '';

  return (
    <div className="space-y-8">
      {/* Welcome banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 p-7 sm:p-9 text-white shadow-xl shadow-purple-200">
        <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/15 blur-2xl" />
        <div className="absolute -bottom-16 right-32 h-40 w-40 rounded-full bg-pink-300/30 blur-2xl" />
        <p className="text-sm font-medium uppercase tracking-wider text-white/80">Dashboard</p>
        <h1 className="mt-1 text-3xl sm:text-4xl font-extrabold">
          Welcome back{name ? `, ${name}` : ''}! 👋
        </h1>
        <p className="mt-2 max-w-2xl text-white/85">
          Add a product, scrape what customers say, then generate an AI report you can view here or get by email.
        </p>
        <div className="mt-5 flex flex-wrap gap-2 text-sm">
          {['1. Add product', '2. Scrape data', '3. Generate report', '4. View report'].map((s) => (
            <span key={s} className="rounded-full bg-white/20 px-3 py-1 font-medium backdrop-blur-sm ring-1 ring-white/30">{s}</span>
          ))}
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-5">
        {/* Add Product */}
        <section className="lg:col-span-2 h-fit rounded-2xl bg-white/85 p-6 shadow-lg shadow-purple-100 ring-1 ring-white backdrop-blur">
          <div className="mb-5 flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-sky-400 to-indigo-500 text-white shadow-md">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M12 5v14M5 12h14" strokeLinecap="round" /></svg>
            </span>
            <div>
              <h2 className="text-lg font-bold text-indigo-950">Add New Product</h2>
              <p className="text-sm text-indigo-900/60">Tell us what to analyse</p>
            </div>
          </div>
          <AddProductForm onProductAdded={handleRefreshNeeded} />
        </section>

        {/* Product List */}
        <section className="lg:col-span-3 rounded-2xl bg-white/85 p-6 shadow-lg shadow-purple-100 ring-1 ring-white backdrop-blur">
          <div className="mb-5 flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 text-white shadow-md">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10" strokeLinecap="round" /></svg>
            </span>
            <div>
              <h2 className="text-lg font-bold text-indigo-950">Your Products</h2>
              <p className="text-sm text-indigo-900/60">Scrape, generate and view reports</p>
            </div>
          </div>
          <ProductList refreshTrigger={refreshKey} onRefreshNeeded={handleRefreshNeeded} />
        </section>
      </div>
    </div>
  );
}
