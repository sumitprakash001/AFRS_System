"use client";

import { useState } from 'react';
import { useUser } from '@clerk/nextjs';
import AddProductForm from '@/components/dashboard/AddProductForm';
import ProductList from '@/components/dashboard/ProductList';

const steps = [
  { n: 1, title: 'Add product', text: 'Name and a few keywords' },
  { n: 2, title: 'Scrape data', text: 'Collect customer comments' },
  { n: 3, title: 'Generate report', text: 'AI writes the analysis' },
  { n: 4, title: 'View report', text: 'Online or in your email' },
];

export default function DashboardPage() {
  const { user, isLoaded } = useUser();
  const [refreshKey, setRefreshKey] = useState(0);
  const [showForm, setShowForm] = useState(false);

  const handleRefreshNeeded = () => {
    setRefreshKey(prevKey => prevKey + 1);
  };

  if (!isLoaded) {
    return <p className="py-20 text-center text-slate-500">Loading your dashboard...</p>;
  }

  const name = user?.firstName || user?.primaryEmailAddress?.emailAddress || '';

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="mt-1 text-slate-600">Welcome back{name ? `, ${name}` : ''}. Manage your products and reports here.</p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold shadow-sm transition-colors ${
            showForm ? 'bg-white text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50' : 'bg-indigo-600 text-white hover:bg-indigo-700'
          }`}
        >
          {showForm ? 'Close' : (
            <>
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M12 5v14M5 12h14" strokeLinecap="round" /></svg>
              Add product
            </>
          )}
        </button>
      </div>

      {/* Steps */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {steps.map((s) => (
          <div key={s.n} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
            <span className="grid h-8 w-8 flex-shrink-0 place-items-center rounded-full bg-indigo-50 text-sm font-bold text-indigo-700">{s.n}</span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900">{s.title}</p>
              <p className="truncate text-xs text-slate-500">{s.text}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Add product (opens with the button) */}
      {showForm && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Add new product</h2>
          <p className="mb-5 text-sm text-slate-500">Tell AFRS what to look for. You can scrape data right after adding it.</p>
          <AddProductForm
            onProductAdded={() => {
              handleRefreshNeeded();
              setShowForm(false);
            }}
          />
        </section>
      )}

      {/* Products */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">Your products</h2>
          <p className="text-sm text-slate-500">Scrape data first, then generate a report.</p>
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
