"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@clerk/nextjs';
import { getProducts, triggerIngestion, triggerEmailReport, deleteProduct, TaskQueueResponse, ProductResponse } from '@/lib/api';
import toast from 'react-hot-toast';

type ActionFunction = (id: number, token: string) => Promise<TaskQueueResponse>;

export default function ProductList({ refreshTrigger, onRefreshNeeded }: { refreshTrigger: number, onRefreshNeeded: () => void }) {
  const { getToken, isLoaded } = useAuth();
  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Separate loading states for different actions per product
  const [scrapeLoading, setScrapeLoading] = useState<Record<number, boolean>>({});
  const [reportLoading, setReportLoading] = useState<Record<number, boolean>>({});
  const [deleteLoading, setDeleteLoading] = useState<Record<number, boolean>>({});

  useEffect(() => {
    const fetchProducts = async () => {
      if (!isLoaded) return;
      setIsLoading(true);
      setError(null);
      try {
        const token = await getToken();
        if (!token) throw new Error("Authentication token not found.");
        const data: ProductResponse[] = await getProducts(token);
        setProducts(data);
      } catch (err) {
        console.error("Failed to fetch products:", err);
        const message = err instanceof Error ? err.message : "An unknown error occurred";
        setError(`Could not load products. ${message}`);
        toast.error(`Error loading products: ${message}`);
      } finally {
        setIsLoading(false);
      }
    };
    fetchProducts();
  }, [getToken, isLoaded, refreshTrigger]);

  // Generic handler for Scrape and Report actions
  const handleQueueAction = async (
      actionFn: ActionFunction,
      productId: number,
      actionName: string,
      setLoadingState: React.Dispatch<React.SetStateAction<Record<number, boolean>>>
    ) => {
    setLoadingState(prev => ({ ...prev, [productId]: true }));
    setError(null);
    const loadingToastId = toast.loading(`Sending ${actionName} request...`);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated.");
      const result = await actionFn(productId, token);
      let successMessage = result.message || `${actionName} task queued!`;
      if (actionName === 'Ingestion') {
          successMessage += " Scraping may take several minutes.";
      } else if (actionName === 'Report Generation') {
          successMessage += " Click 'View Report' to watch it, or check your email in a few minutes.";
      }
      toast.success(successMessage, { id: loadingToastId, duration: 5000 }) // Use toast for success
    } catch (err) {
       console.error(`Failed to trigger ${actionName}:`, err);
       const message = err instanceof Error ? err.message : `An unknown error occurred while queuing ${actionName}.`;
       setError(message); // Keep error state for potential display
       toast.error(`Error: ${message}`); // Use toast for error
    } finally {
       setLoadingState(prev => ({ ...prev, [productId]: false }));
    }
  };

  // Specific handler for Delete action
  const handleDelete = async (productId: number, productName: string) => {
      // --- Confirmation Dialog ---
      if (!window.confirm(`Are you sure you want to delete "${productName}"? This action cannot be undone.`)) {
          return; // Stop if user cancels
      }
      // --- End Confirmation ---

      setDeleteLoading(prev => ({ ...prev, [productId]: true }));
      setError(null);
      try {
          const token = await getToken();
          if (!token) throw new Error("Not authenticated.");
          await deleteProduct(productId, token);
          toast.success(`Product "${productName}" deleted successfully!`);
          onRefreshNeeded(); // Trigger parent to refresh list via refreshTrigger prop
      } catch (err) {
          console.error(`Failed to delete product ${productId}:`, err);
          const message = err instanceof Error ? err.message : `An unknown error occurred while deleting.`;
          setError(message);
          toast.error(`Error deleting product: ${message}`);
      } finally {
          setDeleteLoading(prev => ({ ...prev, [productId]: false }));
      }
  };


  if (isLoading) {
    return (
      <div className="space-y-3">
        {[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-gradient-to-r from-indigo-50 via-purple-50 to-pink-50" />)}
      </div>
    );
  }
  if (error && products.length === 0) {
    return <p className="rounded-xl bg-red-50 px-4 py-3 text-red-600 ring-1 ring-red-100">Error loading products: {error}</p>;
  }

  const btn = "inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold text-white shadow-md transition hover:opacity-90 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0";

  return (
    <div>
      {products.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-purple-200 bg-gradient-to-br from-indigo-50/60 to-pink-50/60 p-10 text-center">
          <p className="text-4xl">📦</p>
          <p className="mt-2 font-semibold text-indigo-950">No products yet</p>
          <p className="text-sm text-indigo-900/60">Add your first product using the form to get started.</p>
        </div>
      ) : (
        <ul className="space-y-4">
          {products.map((product, index) => {
            const busy = scrapeLoading[product.id] || reportLoading[product.id] || deleteLoading[product.id];
            const keywords = product.config?.youtube_keywords ?? [];
            const avatarColors = ['from-sky-400 to-indigo-500', 'from-purple-500 to-fuchsia-500', 'from-pink-500 to-orange-400', 'from-emerald-400 to-teal-500'];
            return (
              <li
                key={product.id}
                className="rounded-2xl bg-white p-4 shadow-md shadow-indigo-100 ring-1 ring-indigo-50 transition hover:shadow-lg hover:shadow-purple-100"
              >
                <div className="flex items-start gap-3">
                  <span className={`grid h-11 w-11 flex-shrink-0 place-items-center rounded-xl bg-gradient-to-br ${avatarColors[index % avatarColors.length]} text-lg font-bold text-white shadow`}>
                    {product.name.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-indigo-950 break-words">{product.name}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-600">ID #{product.id}</span>
                      {keywords.slice(0, 4).map((k) => (
                        <span key={k} className="rounded-full bg-purple-50 px-2 py-0.5 text-xs font-medium text-purple-600">{k}</span>
                      ))}
                      {keywords.length > 4 && <span className="text-xs text-indigo-900/50">+{keywords.length - 4} more</span>}
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                  <button
                    onClick={() => handleQueueAction(triggerIngestion, product.id, 'Ingestion', setScrapeLoading)}
                    disabled={busy}
                    className={`${btn} bg-gradient-to-r from-sky-500 to-indigo-500`}
                  >
                    {scrapeLoading[product.id] ? <><Spinner /> Queuing...</> : 'Scrape Data'}
                  </button>
                  <button
                    onClick={() => handleQueueAction(triggerEmailReport, product.id, 'Report Generation', setReportLoading)}
                    disabled={busy}
                    className={`${btn} bg-gradient-to-r from-emerald-500 to-teal-500`}
                  >
                    {reportLoading[product.id] ? <><Spinner /> Queuing...</> : 'Generate & Email Report'}
                  </button>
                  <Link
                    href={`/dashboard/products/${product.id}/report`}
                    className={`${btn} bg-gradient-to-r from-purple-500 to-pink-500`}
                  >
                    View Report
                  </Link>
                  <button
                    onClick={() => handleDelete(product.id, product.name)}
                    disabled={busy}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-sm font-semibold text-red-600 ring-1 ring-red-200 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {deleteLoading[product.id] ? <><Spinner /> Deleting...</> : 'Delete'}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Spinner() {
  return (
    <svg className="h-4 w-4 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" aria-hidden="true">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
    </svg>
  );
}
