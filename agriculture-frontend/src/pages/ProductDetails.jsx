import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { apiRequest, getProductImageUrl } from "../api.js";

function ProductDetails() {
  const { id } = useParams();
  const [result, setResult] = useState({ id: null, product: null, error: "" });

  useEffect(() => {
    let active = true;
    apiRequest(`/api/products/${encodeURIComponent(id)}`)
      .then(({ product: result }) => {
        if (active) setResult({ id, product: result, error: "" });
      })
      .catch((requestError) => {
        if (active) {
          setResult({
            id,
            product: null,
            error: requestError.message || "Unable to load product details."
          });
        }
      });
    return () => {
      active = false;
    };
  }, [id]);

  const loading = result.id !== id;
  const product = loading ? null : result.product;
  const error = loading ? "" : result.error;

  return (
    <main className="min-h-screen bg-green-50 p-6 sm:p-10">
      <div className="mx-auto max-w-5xl">
        <Link to="/products" className="font-semibold text-green-800 hover:underline">
          ← Back to products
        </Link>
        {loading && <p className="py-12 text-center text-gray-500">Loading product...</p>}
        {error && <p role="alert" className="mt-6 rounded-lg bg-red-100 p-4 text-red-800">{error}</p>}
        {!loading && product && (
          <article className="mt-6 grid overflow-hidden rounded-2xl bg-white shadow-lg md:grid-cols-2">
            {product.image ? (
              <img src={getProductImageUrl(product.image)} alt={product.name} className="h-full min-h-72 w-full object-cover" />
            ) : (
              <div className="flex min-h-72 items-center justify-center bg-green-100 text-7xl" aria-hidden="true">🌱</div>
            )}
            <div className="p-6 sm:p-8">
              <p className="font-semibold text-green-700">{product.category}</p>
              <h1 className="mt-2 text-3xl font-bold text-green-950">{product.name}</h1>
              <p className="mt-4 text-2xl font-bold text-green-800">
                Rs. {Number(product.price).toLocaleString()} / {product.unit}
              </p>
              <p className="mt-2 text-sm text-gray-600">
                {Number(product.quantity)} {product.unit} available
              </p>
              {product.description && <p className="mt-6 whitespace-pre-wrap text-gray-700">{product.description}</p>}
              <dl className="mt-6 space-y-2 border-t border-gray-100 pt-4 text-sm">
                <div><dt className="inline font-semibold">Farmer: </dt><dd className="inline">{product.farmer_name}</dd></div>
                <div><dt className="inline font-semibold">Location: </dt><dd className="inline">{product.location}</dd></div>
                {product.brand && <div><dt className="inline font-semibold">Brand: </dt><dd className="inline">{product.brand}</dd></div>}
              </dl>
              <Link to="/login" className="mt-8 inline-flex rounded-lg bg-green-700 px-5 py-3 font-semibold text-white hover:bg-green-800">
                Sign in to shop
              </Link>
            </div>
          </article>
        )}
      </div>
    </main>
  );
}

export default ProductDetails;
