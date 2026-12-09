import { useEffect, useState } from "react";
import { apiRequest } from "../api.js";

function AdminCategories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/api/admin/categories")
      .then(({ categories: rows }) => setCategories(rows))
      .catch((requestError) => setError(requestError.message || "Unable to load categories."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="min-w-0 p-4 sm:p-8">
      <h1 className="text-2xl font-bold text-green-950 sm:text-3xl">Product Categories</h1>
      <p className="mt-2 text-gray-600">
        Categories are stored on product listings and shown here from current database records.
      </p>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
      {loading && <p className="py-8 text-center text-gray-500">Loading categories...</p>}
      {!loading && categories.length === 0 && !error && (
        <p className="mt-6 rounded-xl bg-white p-8 text-center text-gray-500">
          No product categories are available yet.
        </p>
      )}
      {!loading && categories.length > 0 && (
        <div className="mt-6 overflow-x-auto rounded-xl bg-white shadow-sm">
          <table className="w-full border-collapse text-left">
            <thead className="bg-green-800 text-white">
              <tr>
                <th className="p-4">Category</th>
                <th className="p-4">Products</th>
                <th className="p-4">Published</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((category) => (
                <tr key={category.category} className="border-b border-gray-100">
                  <td className="p-4 font-medium text-gray-900">{category.category}</td>
                  <td className="p-4">{Number(category.product_count)}</td>
                  <td className="p-4">{Number(category.published_count)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

export default AdminCategories;
