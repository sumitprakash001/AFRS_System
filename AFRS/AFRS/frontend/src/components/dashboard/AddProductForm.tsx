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
    "block w-full rounded-xl border border-indigo-100 bg-white px-3.5 py-2.5 text-sm text-indigo-950 placeholder-indigo-300 shadow-sm outline-none transition focus:border-purple-400 focus:ring-4 focus:ring-purple-100";
  const labelClass = "block text-sm font-semibold text-indigo-950 mb-1.5";
  const hintClass = "font-normal text-indigo-900/50";

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="productName" className={labelClass}>Product Name</label>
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
          Search Query <span className={hintClass}>(optional, uses name if blank)</span>
        </label>
        <input
          type="text"
          id="searchQuery"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className={inputClass}
          placeholder="e.g., Oppo Enco Buds3 Pro review"
        />
      </div>

      <div>
        <label htmlFor="youtubeKeywords" className={labelClass}>
          YouTube Keywords <span className={hintClass}>(comma-separated)</span>
        </label>
        <input
          type="text"
          id="youtubeKeywords"
          value={youtubeKeywords}
          onChange={(e) => setYoutubeKeywords(e.target.value)}
          required
          placeholder="e.g., battery, sound, bass, comfort"
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor="redditSubreddits" className={labelClass}>
          Reddit Subreddits <span className={hintClass}>(optional, no r/)</span>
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

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 ring-1 ring-red-100">{error}</p>}

      <button
        type="submit"
        disabled={isLoading}
        className="w-full rounded-xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 py-3 text-sm font-bold text-white shadow-lg shadow-purple-200 transition hover:opacity-90 hover:shadow-purple-300 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isLoading ? 'Adding...' : '+ Add Product'}
      </button>
    </form>
  );
}
