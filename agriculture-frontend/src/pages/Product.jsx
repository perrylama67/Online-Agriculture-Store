import { useEffect, useState } from "react";
import { Link } from "react-router";
import { apiRequest, getProductImageUrl } from "../api.js";
import { useSiteHeroImage } from "../hooks/useSiteHeroImage.js";
import hero from "../assets/productHero.jpg";

function Product() {
  const { image: heroImage } = useSiteHeroImage("products", hero);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/api/products/categories")
      .then(({ categories: availableCategories }) => setCategories(availableCategories))
      .catch((requestError) => setError(requestError.message || "Unable to load categories."));
  }, []);

  useEffect(() => {
    let active = true;
    const parameters = new URLSearchParams();
    if (search.trim()) parameters.set("search", search.trim());
    if (category) parameters.set("category", category);

    apiRequest(`/api/products${parameters.size ? `?${parameters}` : ""}`)
      .then(({ products: availableProducts }) => {
        if (active) setProducts(availableProducts);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || "Unable to load products.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [search, category]);

  return (
    <div>
      <section
        className="relative min-h-150 w-full flex items-center justify-center bg-cover bg-center"
        style={{ backgroundImage: `url(${heroImage})` }}
      >
        <div aria-hidden="true" className="absolute inset-0 bg-black/70"></div>
        <div className="relative z-10 max-w-3xl px-6 text-center text-white">
          <h1 className="mb-6 text-4xl font-bold md:text-6xl">
            Fresh from Our Farms, Healthy for Your Family
          </h1>
          <p className="mb-8 text-lg leading-relaxed md:text-xl">
            Browse products submitted by local farmers and approved for the marketplace.
          </p>
        </div>
      </section>

      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold text-green-900">Published Products</h2>
            <p className="mt-1 text-gray-600">Only approved products currently in stock are shown.</p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <label className="sr-only" htmlFor="product-search">Search products</label>
            <input
              id="product-search"
              type="search"
              value={search}
              onChange={(event) => {
                setLoading(true);
                setError("");
                setSearch(event.target.value);
              }}
              placeholder="Search products..."
              className="rounded-lg border border-gray-300 px-4 py-2"
            />
            <label className="sr-only" htmlFor="product-category">Filter by category</label>
            <select
              id="product-category"
              value={category}
              onChange={(event) => {
                setLoading(true);
                setError("");
                setCategory(event.target.value);
              }}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2"
            >
              <option value="">All categories</option>
              {categories.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </div>
        </div>

        {loading && <p className="py-12 text-center text-gray-500">Loading products...</p>}
        {error && <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-700">{error}</p>}
        {!loading && !error && products.length === 0 && (
          <p className="rounded-xl bg-green-50 p-8 text-center text-gray-600">
            No published products match your search.
          </p>
        )}

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {products.map((product) => (
            <Link
              key={product.id}
              to={`/product/${product.id}`}
              className="overflow-hidden rounded-xl border border-gray-200 bg-white transition hover:-translate-y-1 hover:shadow-lg"
            >
              {product.image ? (
                <img
                  src={getProductImageUrl(product.image)}
                  alt={product.name}
                  className="h-48 w-full object-cover"
                />
              ) : (
                <div className="flex h-48 items-center justify-center bg-green-50 text-5xl" aria-hidden="true">🌱</div>
              )}
              <div className="p-4">
                <p className="text-sm font-semibold text-green-700">{product.category}</p>
                <h3 className="mt-1 text-lg font-bold text-gray-900">{product.name}</h3>
                <p className="mt-2 font-semibold text-green-800">
                  Rs. {Number(product.price).toLocaleString()} / {product.unit}
                </p>
                <p className="mt-2 text-sm text-gray-600">
                  {product.farmer_name} · {product.location}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}

export default Product;
