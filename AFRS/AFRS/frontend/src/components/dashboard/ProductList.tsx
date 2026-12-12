"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@clerk/nextjs';
import { getProducts, triggerIngestion, triggerEmailReport, deleteProduct, TaskQueueResponse, ProductResponse } from '@/lib/api';
import toast from 'react-hot-toast';

type ActionFunction = (id: number, token: string) => Promise<TaskQueueResponse>;

export default function ProductList({ refreshTrigger, onRefreshNeeded, onAddClick }: { refreshTrigger: number, onRefreshNeeded: () => void, onAddClick?: () => void }) {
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
      <div className="divide-y divide-stone-100">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-4 px-6 py-4">
            <div className="h-10 w-10 animate-pulse rounded-full bg-stone-200" />
            <div className="h-4 w-1/3 animate-pulse rounded bg-stone-200" />
          </div>
        ))}
      </div>
    );
  }
  if (error && products.length === 0) {
    return <p className="m-6 rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">Error loading products: {error}</p>;
  }

  if (products.length === 0) {
    return (
      <div className="px-6 py-14 text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-orange-50 text-orange-600">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M20 7l-8-4-8 4m16 0v10l-8 4m8-14l-8 4m0 10L4 17V7m8 14V11M4 7l8 4" strokeLinejoin="round" /></svg>
        </div>
        <p className="font-display mt-3 text-xl text-stone-900">No products yet</p>
        <p className="text-sm text-stone-500">Add your first product to start collecting feedback.</p>
        {onAddClick && (
          <button onClick={onAddClick} className="mt-4 rounded bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-700">
            Add product
          </button>
        )}
      </div>
    );
  }

  const outlineBtn = "inline-flex items-center justify-center gap-1.5 rounded border border-stone-300 bg-white px-3 py-1.5 text-sm font-semibold text-stone-800 transition-colors hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div>
      {/* Column titles (desktop) */}
      <div className="hidden grid-cols-12 gap-4 border-b border-stone-100 bg-stone-50/60 px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-stone-500 md:grid">
        <div className="col-span-4">Product</div>
        <div className="col-span-3">Keywords</div>
        <div className="col-span-5 text-right">Actions</div>
      </div>

      <ul className="divide-y divide-stone-100">
        {products.map((product) => {
          const busy = scrapeLoading[product.id] || reportLoading[product.id] || deleteLoading[product.id];
          const keywords = product.config?.youtube_keywords ?? [];
          return (
            <li key={product.id} className="grid gap-3 px-6 py-4 transition-colors hover:bg-orange-50/30 md:grid-cols-12 md:items-center md:gap-4">
              {/* Product */}
              <div className="flex items-center gap-3 md:col-span-4 min-w-0">
                <span className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-full bg-orange-600 text-sm font-bold text-white">
                  {product.name.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-stone-900 break-words">{product.name}</p>
                  <p className="text-xs text-stone-500">ID #{product.id}</p>
                </div>
              </div>

              {/* Keywords */}
              <div className="flex flex-wrap gap-1.5 md:col-span-3">
                {keywords.length === 0 && <span className="text-sm text-stone-400">—</span>}
                {keywords.slice(0, 3).map((k) => (
                  <span key={k} className="rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-medium text-orange-800">{k}</span>
                ))}
                {keywords.length > 3 && <span className="text-xs text-stone-500 self-center">+{keywords.length - 3}</span>}
              </div>

              {/* Actions */}
              <div className="flex flex-wrap gap-2 md:col-span-5 md:justify-end">
                <button
                  onClick={() => handleQueueAction(triggerIngestion, product.id, 'Ingestion', setScrapeLoading)}
                  disabled={busy}
                  className={outlineBtn}
                  title="Collect customer comments"
                >
                  {scrapeLoading[product.id] ? <><Spinner /> Queuing</> : 'Scrape'}
                </button>
                <button
                  onClick={() => handleQueueAction(triggerEmailReport, product.id, 'Report Generation', setReportLoading)}
                  disabled={busy}
                  className="inline-flex items-center justify-center gap-1.5 rounded bg-stone-900 px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-50"
                  title="Generate the AI report and email it"
                >
                  {reportLoading[product.id] ? <><Spinner /> Queuing</> : 'Generate report'}
                </button>
                <Link href={`/dashboard/products/${product.id}/report`} className={outlineBtn}>
                  View report
                </Link>
                <button
                  onClick={() => handleDelete(product.id, product.name)}
                  disabled={busy}
                  className="inline-flex items-center justify-center rounded border border-transparent p-1.5 text-stone-400 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                  title="Delete product"
                  aria-label={`Delete ${product.name}`}
                >
                  {deleteLoading[product.id] ? <Spinner /> : (
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                      <path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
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
