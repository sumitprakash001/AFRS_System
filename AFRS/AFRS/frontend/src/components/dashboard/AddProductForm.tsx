"use client"; // Keep this! Uses client-side hooks and state

import { useState } from 'react';
import { useAuth } from '@clerk/nextjs';
import { addProduct, ProductCreateData } from '@/lib/api'; // Import API function and type
import toast from 'react-hot-toast'; // Import toast for notifications

// Define the expected props
interface AddProductFormProps {
  onProductAdded: () => void; // Function to call after adding a product
}

export default function AddProductForm({ onProductAdded }: AddProductFormProps) {
  // Clerk hook to get authentication token
  const { getToken } = useAuth();

  // State for form fields
  const [productName, setProductName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [youtubeKeywords, setYoutubeKeywords] = useState(''); // Store as comma-separated string
  const [redditSubreddits, setRedditSubreddits] = useState(''); // Store as comma-separated string

  // State for UI feedback
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); // Prevent default form submission
    setIsLoading(true); // Show loading state
    setError(null); // Clear previous errors
    const loadingToastId = toast.loading('Adding product...'); // Show loading toast

    try {
      // Get authentication token from Clerk
      const token = await getToken();
      if (!token) {
        throw new Error("Authentication token not found. Please sign in again.");
      }

      // Prepare data payload for the backend API, matching ProductCreate schema
      const productData: ProductCreateData = {
        name: productName,
        config: {
          search_query: searchQuery.trim() || null, // Send null if empty, trim whitespace
          // Split comma-separated strings into arrays, trim whitespace, remove empty entries
          youtube_keywords: youtubeKeywords.split(',').map(k => k.trim()).filter(Boolean),
          reddit_subreddits: redditSubreddits.split(',').map(s => s.trim()).filter(Boolean),
        }
      };

      // Call the API function from lib/api.ts
      await addProduct(productData, token);

      // Reset form fields on success
      setProductName('');
      setSearchQuery('');
      setYoutubeKeywords('');
      setRedditSubreddits('');

      toast.success('Product added successfully!', { id: loadingToastId }); // Update toast on success

      // Notify the parent component (DashboardPage) to refresh the product list
      onProductAdded();

    } catch (err) {
      console.error("Failed to add product:", err);
      // Determine the error message
      let errorMessage = "Could not add product.";
      if (err instanceof Error) {
        errorMessage = err.message;
      } else if (typeof err === 'string') {
        errorMessage = err;
      }
      setError(errorMessage); // Set error state for potential display in form
      toast.error(`Error: ${errorMessage}`, { id: loadingToastId }); // Update toast on error
    } finally {
      setIsLoading(false); // Hide loading state
      // Ensure loading toast is dismissed even if error occurs early
      if (loadingToastId) {
          toast.dismiss(loadingToastId);
      }
    }
  };

  const inputClass =
    "block w-full rounded border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 placeholder-stone-400 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100";
  const labelClass = "block text-sm font-semibold text-stone-800 mb-1.5";
  const hintClass = "font-normal text-stone-500";

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <label htmlFor="productName" className={labelClass}>Product name</label>
          <input
            type="text"
            id="productName"
            value={productName}
            onChange={(e) => setProductName(e.target.value)}
            required
            className={inputClass}
            placeholder="e.g., Oppo Enco Buds3 Pro"
          />
        </div>

        <div>
          <label htmlFor="searchQuery" className={labelClass}>
            YouTube search <span className={hintClass}>(optional, what to search for)</span>
          </label>
          <input
            type="text"
            id="searchQuery"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={inputClass}
            placeholder="e.g., Oppo Enco Buds3 Pro review (leave empty to use the name)"
          />
        </div>

        <div>
          <label htmlFor="youtubeKeywords" className={labelClass}>
            YouTube keywords <span className={hintClass}>(comma-separated)</span>
          </label>
          <input
            type="text"
            id="youtubeKeywords"
            value={youtubeKeywords}
            onChange={(e) => setYoutubeKeywords(e.target.value)}
            required
            placeholder="e.g., battery, sound, comfort"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="redditSubreddits" className={labelClass}>
            Reddit subreddits <span className={hintClass}>(optional, no r/)</span>
          </label>
          <input
            type="text"
            id="redditSubreddits"
            value={redditSubreddits}
            onChange={(e) => setRedditSubreddits(e.target.value)}
            placeholder="e.g., headphones, earbuds"
            className={inputClass}
          />
        </div>
      </div>

      {error && <p className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isLoading}
          className="rounded bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? 'Adding...' : 'Add product'}
        </button>
      </div>
    </form>
  );
}
