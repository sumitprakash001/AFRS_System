"use client";

import { useState } from 'react';
import { useUser } from '@clerk/nextjs';
import AddProductForm from '@/components/dashboard/AddProductForm';
import ProductList from '@/components/dashboard/ProductList';
import StatsRow from '@/components/dashboard/StatsRow';

const steps = [
  { title: 'Add product', text: 'Name & keywords' },
  { title: 'Scrape data', text: 'Collect comments' },
  { title: 'Generate report', text: 'AI analysis' },
  { title: 'View report', text: 'Online or email' },
];

export default function DashboardPage() {
  const { user, isLoaded } = useUser();
  const [refreshKey, setRefreshKey] = useState(0);
  const [showForm, setShowForm] = useState(false);

  const handleRefreshNeeded = () => setRefreshKey((k) => k + 1);

  if (!isLoaded) {
    return <p className="py-20 text-center text-stone-500">Loading your dashboard...</p>;
  }

  const name = user?.firstName || user?.primaryEmailAddress?.emailAddress || '';

  return (
    <div className="space-y-5">
      {/* Heading */}
      <div className="flex flex-col gap-4 pb-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-orange-600">Dashboard</p>
          <h1 className="font-display mt-1 text-4xl text-stone-900">Welcome back{name ? `, ${name}` : ''}</h1>
          <p className="mt-1 text-stone-500">Manage your products and AI feedback reports.</p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className={`rounded px-5 py-2.5 text-sm font-semibold transition-colors ${
            showForm ? 'border border-stone-300 bg-white text-stone-800 hover:bg-stone-50' : 'bg-stone-900 text-white hover:bg-stone-700'
          }`}
        >
          {showForm ? 'Close' : '+ Add product'}
        </button>
      </div>

      <StatsRow refreshTrigger={refreshKey} />

      {/* Steps */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {steps.map((s, i) => (
          <div key={s.title} className="flex items-center gap-3 rounded border border-stone-200 bg-white px-4 py-3">
            <span className="grid h-8 w-8 flex-shrink-0 place-items-center rounded-full bg-stone-900 text-sm font-bold text-white">{i + 1}</span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-stone-900">{s.title}</p>
              <p className="truncate text-xs text-stone-500">{s.text}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Add product */}
      {showForm && (
        <section className="rounded border border-stone-200 bg-white p-6">
          <h2 className="font-display text-2xl text-stone-900">Add a new product</h2>
          <p className="mb-5 mt-1 text-sm text-stone-500">Tell AFRS what to look for. You can scrape data right after adding it.</p>
          <AddProductForm
            onProductAdded={() => {
              handleRefreshNeeded();
              setShowForm(false);
            }}
          />
        </section>
      )}

      {/* Products */}
      <section className="rounded border border-stone-200 bg-white">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-stone-100 px-6 py-4">
          <h2 className="text-lg font-bold text-stone-900">Your products</h2>
          <span className="text-sm text-stone-500">Scrape first, then generate a report</span>
        </div>
        <ProductList
          refreshTrigger={refreshKey}
          onRefreshNeeded={handleRefreshNeeded}
          onAddClick={() => setShowForm(true)}
        />
      </section>
    </div>
  );
}
