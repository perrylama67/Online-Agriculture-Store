import { useCallback, useEffect, useState } from "react";
import { API_BASE_URL, getProductImageUrl } from "../api.js";

function ManageProduct() {
  const [status, setStatus] = useState("Pending");
  const [products, setProducts] = useState([]);
  const [reasons, setReasons] = useState({});
  const [loading, setLoading] = useState(true);
  const [reviewingId, setReviewingId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadProducts = useCallback(async () => {
    try {
      const filter = status === "All" ? "" : `?status=${encodeURIComponent(status)}`;
      const response = await fetch(`${API_BASE_URL}/api/admin/products${filter}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "Unable to load products.");
      setProducts(data.products);
    } catch (requestError) {
      setError(requestError.message || "Unable to load products.");
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const reviewProduct = async (product, decision) => {
    const reason = reasons[product.id]?.trim() || "";
    if (decision === "Rejected" && !reason) {
      setError("Enter a reason before rejecting a product.");
      return;
    }

    setReviewingId(product.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/products/${product.id}/approval`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ status: decision, reason })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "Unable to review product.");
      setNotice(data.message);
      setLoading(true);
      await loadProducts();
    } catch (requestError) {
      setError(requestError.message || "Unable to review product.");
    } finally {
      setReviewingId(null);
    }
  };

  return (
    <div className="min-w-0 p-4 sm:p-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-green-950 sm:text-3xl">Manage Products</h1>
          <p className="mt-1 text-gray-600">Review products before they become visible to shoppers.</p>
        </div>
        <label className="text-sm font-semibold text-gray-700">
          Approval status
          <select
            value={status}
            onChange={(event) => {
              setLoading(true);
              setError("");
              setStatus(event.target.value);
            }}
            className="ml-2 rounded-lg border border-gray-300 bg-white px-3 py-2"
          >
            <option>Pending</option>
            <option>Approved</option>
            <option>Rejected</option>
            <option>All</option>
          </select>
        </label>
      </header>

      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
      {notice && <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 text-green-800">{notice}</p>}
      {loading && <p className="py-8 text-center text-gray-500">Loading products...</p>}
      {!loading && products.length === 0 && !error && (
        <p className="rounded-xl bg-white p-8 text-center text-gray-500">
          No {status === "All" ? "" : `${status.toLowerCase()} `}products found.
        </p>
      )}

      <div className="grid gap-5 xl:grid-cols-2">
        {products.map((product) => (
          <article key={product.id} className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm sm:flex">
            {product.image && (
              <img src={getProductImageUrl(product.image)} alt={product.name} className="h-52 w-full object-cover sm:h-auto sm:w-48" />
            )}
            <div className="min-w-0 flex-1 p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-gray-900">{product.name}</h2>
                  <p className="text-sm text-gray-600">{product.category} · {product.location}</p>
                </div>
                <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-800">{product.approval_status}</span>
              </div>
              <p className="mt-3 font-semibold">Rs. {Number(product.price).toLocaleString()} / {product.unit}</p>
              <p className="mt-1 text-sm text-gray-600">Stock: {Number(product.quantity)} · {product.stockStatus}</p>
              <p className="mt-1 text-sm text-gray-600">Submitted by {product.farmer_name} ({product.farmer_email})</p>
              {product.description && <p className="mt-3 line-clamp-3 text-sm text-gray-700">{product.description}</p>}
              {product.approval_reason && <p className="mt-2 text-sm text-red-700">Review note: {product.approval_reason}</p>}
              <label className="mt-4 block text-sm font-semibold text-gray-700">
                Rejection reason
                <textarea
                  rows="2"
                  maxLength="1000"
                  value={reasons[product.id] || ""}
                  onChange={(event) => setReasons((previous) => ({ ...previous, [product.id]: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 font-normal"
                />
              </label>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={reviewingId === product.id}
                  onClick={() => reviewProduct(product, "Approved")}
                  className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-50"
                >
                  Approve and publish
                </button>
                <button
                  type="button"
                  disabled={reviewingId === product.id}
                  onClick={() => reviewProduct(product, "Rejected")}
                  className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                >
                  Reject
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export default ManageProduct;
