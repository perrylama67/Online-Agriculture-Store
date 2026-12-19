import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { apiRequest, getProductImageUrl, getStoredUser } from "../api.js";

function productWords(...values) {
  return new Set(
    values
      .flatMap((value) => String(value || "").toLowerCase().match(/[a-z0-9]+/g) || [])
      .filter((word) => word.length > 2)
  );
}

function wordSimilarity(first, second) {
  if (!first.size || !second.size) return 0;
  let sharedWords = 0;
  first.forEach((word) => {
    if (second.has(word)) sharedWords += 1;
  });
  return (2 * sharedWords) / (first.size + second.size);
}

function similarityScore(candidate, current) {
  let score = 0;
  if (String(candidate.category || "").toLowerCase() === String(current.category || "").toLowerCase()) {
    score += 5;
  }
  if (
    candidate.brand &&
    current.brand &&
    String(candidate.brand).toLowerCase() === String(current.brand).toLowerCase()
  ) {
    score += 2;
  }
  if (
    candidate.unit &&
    current.unit &&
    String(candidate.unit).toLowerCase() === String(current.unit).toLowerCase()
  ) {
    score += 0.5;
  }
  score += 3 * wordSimilarity(
    productWords(candidate.name),
    productWords(current.name)
  );
  score += wordSimilarity(
    productWords(candidate.description),
    productWords(current.description)
  );
  return score;
}

function ProductDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const user = getStoredUser();
  const role = String(user?.role || "").toLowerCase();
  const userId = user?.id;
  const userName = user?.name || "";
  const [detailState, setDetailState] = useState({ id: null, product: null, error: "" });
  const [recommendationState, setRecommendationState] = useState({
    id: null,
    products: [],
    error: ""
  });
  const [ratingState, setRatingState] = useState({
    id: null,
    ratingCount: 0,
    averageRating: null,
    reviews: [],
    error: ""
  });
  const [actionState, setActionState] = useState({ notice: "", error: "", working: false });
  const [quantityAction, setQuantityAction] = useState(null);
  const [selectedQuantity, setSelectedQuantity] = useState(1);

  const openQuantitySheet = (action) => {
    setSelectedQuantity(1);
    setActionState((previous) => ({ ...previous, notice: "", error: "" }));
    setQuantityAction(action);
  };

  const closeQuantitySheet = () => {
    if (!actionState.working) setQuantityAction(null);
  };

  useEffect(() => {
    let active = true;
    const loadProduct = async () => {
      try {
        let result;
        if (role === "farmer" && localStorage.getItem("token")) {
          try {
            result = await apiRequest(`/api/farmer/products/${encodeURIComponent(id)}`);
          } catch (ownerError) {
            if (ownerError.message !== "Product not found.") throw ownerError;
            result = await apiRequest(`/api/products/${encodeURIComponent(id)}`);
          }
        } else {
          result = await apiRequest(`/api/products/${encodeURIComponent(id)}`);
        }

        if (active) {
          const product = result.product;
          setDetailState({
            id,
            product: {
              ...product,
              farmer_name: product.farmer_name ||
                (String(product.farmer_id) === String(userId) ? userName : "")
            },
            error: ""
          });
        }
      } catch (requestError) {
        if (active) {
          setDetailState({
            id,
            product: null,
            error: requestError.message || "Unable to load product details."
          });
        }
      }
    };
    loadProduct();
    return () => {
      active = false;
    };
  }, [id, role, userId, userName]);

  useEffect(() => {
    let active = true;
    apiRequest(`/api/products/${encodeURIComponent(id)}/ratings`)
      .then((result) => {
        if (active) {
          setRatingState({
            id,
            ratingCount: result.ratingCount,
            averageRating: result.averageRating,
            reviews: result.reviews,
            error: ""
          });
        }
      })
      .catch((requestError) => {
        if (active) {
          setRatingState({
            id,
            ratingCount: 0,
            averageRating: null,
            reviews: [],
            error: requestError.message || "Unable to load product ratings."
          });
        }
      });
    return () => {
      active = false;
    };
  }, [id]);

  const loading = detailState.id !== id;
  const product = loading ? null : detailState.product;
  const error = loading ? "" : detailState.error;
  const ownProduct = role === "farmer" &&
    product &&
    String(product.farmer_id) === String(userId);
  const productAvailable = product &&
    (!product.approval_status || product.approval_status === "Approved") &&
    Number(product.quantity) > 0 &&
    product.stockStatus !== "Out of Stock";
  const canShop = ["customer", "user", "farmer"].includes(role);
  const canPurchase = Boolean(productAvailable && !ownProduct && canShop);
  const availableQuantity = Number(product?.quantity || 0);
  const selectedTotal = selectedQuantity * Number(product?.price || 0);
  const detailHref = role === "farmer"
    ? ownProduct ? "/farmer#farmer-products" : "/farmer#farmer-marketplace"
    : ["customer", "user"].includes(role) ? "/customer#products" : "/products";

  useEffect(() => {
    if (!product || loading) return undefined;
    let active = true;
    apiRequest("/api/products")
      .then(({ products: availableProducts }) => {
        const recommendations = availableProducts
          .filter((candidate) =>
            String(candidate.id) !== String(product.id) &&
            (role !== "farmer" || String(candidate.farmer_id) !== String(userId))
          )
          .map((candidate) => ({
            ...candidate,
            similarity: similarityScore(candidate, product)
          }))
          .filter((candidate) => candidate.similarity > 0)
          .sort((first, second) =>
            second.similarity - first.similarity ||
            Number(second.id) - Number(first.id)
          )
          .slice(0, 4);
        if (active) setRecommendationState({ id, products: recommendations, error: "" });
      })
      .catch((requestError) => {
        if (active) {
          setRecommendationState({
            id,
            products: [],
            error: requestError.message || "Unable to load recommended products."
          });
        }
      });
    return () => {
      active = false;
    };
  }, [id, loading, product, role, userId]);

  const handleAddToCart = async () => {
    if (!localStorage.getItem("token")) {
      navigate("/login");
      return;
    }
    if (!selectedQuantity || selectedQuantity > availableQuantity) {
      setActionState({
        notice: "",
        error: "Please select an available quantity.",
        working: false
      });
      return;
    }
    setActionState({ notice: "", error: "", working: true });
    try {
      await apiRequest("/api/cart/items", {
        method: "POST",
        body: { productId: product.id, quantity: selectedQuantity }
      });
      setActionState({
        notice: `${product.name} added to your cart.`,
        error: "",
        working: false
      });
      setQuantityAction(null);
    } catch (requestError) {
      setActionState({
        notice: "",
        error: requestError.message || "Unable to add this product to your cart.",
        working: false
      });
    }
  };

  const handleBuyNow = () => {
    if (!localStorage.getItem("token")) {
      navigate("/login");
      return;
    }
    if (!selectedQuantity || selectedQuantity > availableQuantity) {
      setActionState({
        notice: "",
        error: "Please select an available quantity.",
        working: false
      });
      return;
    }
    navigate(role === "farmer" ? "/farmer/checkout" : "/customer/checkout", {
      state: { buyNow: { productId: product.id, quantity: selectedQuantity } }
    });
  };

  return (
    <main className="min-h-screen bg-green-50 p-6 sm:p-10">
      <div className="mx-auto max-w-5xl">
        <Link to={detailHref} className="font-semibold text-green-800 text bg-amber-50 rounded-lg px-4 py-2 hover:bg-amber-100">
          Back
        </Link>
        {loading && <p className="py-12 text-center text-gray-500">Loading product...</p>}
        {error && <p role="alert" className="mt-6 rounded-lg bg-red-100 p-4 text-red-800">{error}</p>}
        {!loading && product && (
          <>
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
                <dl className="mt-4 space-y-2 text-sm text-gray-700">
                  <div>
                    <dt className="inline font-semibold">Availability: </dt>
                    <dd className="inline">
                      {product.approval_status && product.approval_status !== "Approved"
                        ? `${product.approval_status} approval`
                        : productAvailable
                          ? product.stockStatus || "Available"
                          : "Out of Stock"}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline font-semibold">Quantity: </dt>
                    <dd className="inline">{Number(product.quantity)} {product.unit} available</dd>
                  </div>
                </dl>
                {product.description
                  ? <p className="mt-6 whitespace-pre-wrap text-gray-700">{product.description}</p>
                  : <p className="mt-6 text-gray-500">No product description provided.</p>}
                <dl className="mt-6 space-y-2 border-t border-gray-100 pt-4 text-sm">
                  <div><dt className="inline font-semibold">Farmer: </dt><dd className="inline">{product.farmer_name || "Local farmer"}</dd></div>
                  {product.farmer_phone && <div><dt className="inline font-semibold">Contact: </dt><dd className="inline">{product.farmer_phone}</dd></div>}
                  <div><dt className="inline font-semibold">Location: </dt><dd className="inline">{product.location}</dd></div>
                  {(product.farmer_province || product.farmer_district || product.farmer_municipality) && (
                    <div>
                      <dt className="inline font-semibold">Pickup address: </dt>
                      <dd className="inline">
                        {[product.farmer_address_line, product.farmer_municipality, product.farmer_district, product.farmer_province]
                          .filter(Boolean).join(", ")}
                        {product.farmer_ward ? `, Ward ${product.farmer_ward}` : ""}
                      </dd>
                    </div>
                  )}
                  {product.brand && <div><dt className="inline font-semibold">Brand: </dt><dd className="inline">{product.brand}</dd></div>}
                </dl>
                {ownProduct && (
                  <p className="mt-6 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                    You cannot purchase your own product.
                  </p>
                )}
                {actionState.error && <p role="alert" className="mt-5 rounded-lg bg-red-100 p-3 text-red-800">{actionState.error}</p>}
                {actionState.notice && <p role="status" className="mt-5 rounded-lg bg-green-100 p-3 text-green-800">{actionState.notice}</p>}
                {canPurchase && (
                  <div className="mt-6 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => openQuantitySheet("cart")}
                      className="rounded-lg border border-green-700 px-5 py-3 font-semibold text-green-800 hover:bg-green-50 disabled:opacity-60"
                    >
                      Add to Cart
                    </button>
                    <button
                      type="button"
                      onClick={() => openQuantitySheet("buy")}
                      className="rounded-lg bg-green-700 px-5 py-3 font-semibold text-white hover:bg-green-800"
                    >
                      Buy Now
                    </button>
                  </div>
                )}
                {!canShop && (
                  <Link to="/login" className="mt-8 inline-flex rounded-lg bg-green-700 px-5 py-3 font-semibold text-white hover:bg-green-800">
                    Sign in to shop
                  </Link>
                )}
                {canShop && !ownProduct && !productAvailable && (
                  <p className="mt-6 text-sm font-semibold text-gray-600">This product is currently unavailable.</p>
                )}
              </div>
            </article>

            <section className="mt-8 rounded-2xl bg-white p-6 shadow-sm sm:p-8">
              <h2 className="text-2xl font-bold text-green-950">Customer Ratings &amp; Reviews</h2>
              {ratingState.id !== id ? (
                <p className="mt-4 text-gray-500">Loading ratings...</p>
              ) : ratingState.error ? (
                <p role="alert" className="mt-4 rounded-lg bg-red-100 p-3 text-red-800">
                  {ratingState.error}
                </p>
              ) : ratingState.ratingCount === 0 ? (
                <p className="mt-4 text-gray-600">No ratings yet</p>
              ) : (
                <>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <span
                      className="text-2xl tracking-wide text-amber-400"
                      aria-label={`${ratingState.averageRating} out of 5 stars`}
                    >
                      {"★".repeat(Math.round(ratingState.averageRating))}
                      {"☆".repeat(5 - Math.round(ratingState.averageRating))}
                    </span>
                    <strong className="text-xl text-gray-900">
                      {Number(ratingState.averageRating).toFixed(1)} / 5
                    </strong>
                    <span className="text-sm text-gray-600">
                      Based on {ratingState.ratingCount} customer rating{ratingState.ratingCount === 1 ? "" : "s"}.
                    </span>
                  </div>
                  {ratingState.reviews.length > 0 && (
                    <ul className="mt-6 divide-y divide-gray-100">
                      {ratingState.reviews.map((review, index) => (
                        <li key={`${review.created_at}-${index}`} className="py-4 first:pt-0 last:pb-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-semibold text-gray-800">Verified customer</p>
                            <span className="text-amber-500" aria-label={`${review.rating} out of 5 stars`}>
                              {"★".repeat(Number(review.rating))}
                              {"☆".repeat(5 - Number(review.rating))}
                            </span>
                          </div>
                          <p className="mt-2 whitespace-pre-wrap text-gray-700">{review.comment}</p>
                          <time className="mt-2 block text-xs text-gray-500">
                            {new Date(review.created_at).toLocaleDateString()}
                          </time>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </section>

            <section className="mt-8 rounded-2xl bg-white p-6 shadow-sm sm:p-8">
              <h2 className="text-2xl font-bold text-green-950">Recommended Products</h2>
              {recommendationState.id !== id && (
                <p className="py-6 text-center text-gray-500">Finding similar products...</p>
              )}
              {recommendationState.id === id && recommendationState.error && (
                <p role="alert" className="mt-4 rounded-lg bg-red-100 p-3 text-red-800">
                  {recommendationState.error}
                </p>
              )}
              {recommendationState.id === id && !recommendationState.error &&
                recommendationState.products.length === 0 && (
                  <p className="py-6 text-center text-gray-500">No similar products are available right now.</p>
                )}
              <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {recommendationState.id === id && recommendationState.products.map((item) => (
                  <Link
                    key={item.id}
                    to={`/product/${item.id}`}
                    className="overflow-hidden rounded-xl border border-gray-200 transition hover:-translate-y-1 hover:shadow-lg"
                  >
                    {item.image ? (
                      <img src={getProductImageUrl(item.image)} alt={item.name} className="h-40 w-full object-cover" />
                    ) : (
                      <div className="flex h-40 items-center justify-center bg-green-50 text-5xl" aria-hidden="true">🌱</div>
                    )}
                    <div className="p-4">
                      <p className="font-bold text-gray-800">{item.name}</p>
                      <p className="mt-2 font-semibold text-green-700">
                        Rs. {Number(item.price).toLocaleString()} / {item.unit}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
      {canPurchase && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-gray-200 bg-white px-3 py-2 shadow-[0_-4px_18px_rgba(0,0,0,.08)] sm:hidden">
          <div className="grid grid-cols-3 gap-2">
            {product?.farmer_phone ? (
              <a href={`tel:${product.farmer_phone}`} className="rounded-lg border border-green-700 py-3 text-center text-sm font-semibold text-green-800">
                Contact Farmer
              </a>
            ) : (
              <span className="rounded-lg border border-gray-300 py-3 text-center text-sm text-gray-500">Contact Farmer</span>
            )}
            <button type="button" onClick={() => openQuantitySheet("cart")} className="rounded-lg border border-green-700 py-3 text-sm font-semibold text-green-800">
              Add to Cart
            </button>
            <button type="button" onClick={() => openQuantitySheet("buy")} className="rounded-lg bg-green-700 py-3 text-sm font-semibold text-white">
              Buy Now
            </button>
          </div>
        </div>
      )}
      {quantityAction && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/40 sm:items-center" role="dialog" aria-modal="true" aria-label="Select quantity">
          <div className="w-full rounded-t-2xl bg-white p-5 shadow-xl sm:max-w-md sm:rounded-2xl">
            <div className="flex items-start gap-4">
              {product?.image ? (
                <img src={getProductImageUrl(product.image)} alt="" className="h-20 w-20 rounded-lg object-cover" />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-lg bg-green-50 text-3xl">🌱</div>
              )}
              <div className="min-w-0 flex-1">
                <h2 className="font-bold text-gray-900">{product?.name}</h2>
                <p className="mt-1 text-sm font-semibold text-green-700">Rs. {Number(product?.price).toLocaleString()} / {product?.unit}</p>
                <p className="mt-1 text-xs text-gray-500">{availableQuantity} {product?.unit} available</p>
              </div>
              <button type="button" onClick={closeQuantitySheet} className="text-2xl leading-none text-gray-500" aria-label="Close">×</button>
            </div>
            <div className="mt-5 flex items-center justify-between">
              <span className="font-semibold text-gray-700">Quantity</span>
              <div className="flex items-center overflow-hidden rounded-lg border border-gray-300">
                <button type="button" onClick={() => setSelectedQuantity((value) => Math.max(1, value - 1))} className="h-10 w-10 text-xl" aria-label="Decrease quantity">−</button>
                <input
                  type="number"
                  min="1"
                  max={availableQuantity}
                  step="any"
                  value={selectedQuantity}
                  onChange={(event) => setSelectedQuantity(Math.min(availableQuantity, Math.max(1, Number(event.target.value) || 1)))}
                  className="h-10 w-16 border-x border-gray-300 text-center"
                />
                <button type="button" onClick={() => setSelectedQuantity((value) => Math.min(availableQuantity, value + 1))} className="h-10 w-10 text-xl" aria-label="Increase quantity">+</button>
              </div>
            </div>
            <div className="mt-5 flex items-center justify-between border-t pt-4">
              <span className="text-gray-600">Total</span>
              <strong className="text-xl text-green-800">Rs. {selectedTotal.toLocaleString()}</strong>
            </div>
            {actionState.error && <p role="alert" className="mt-3 text-sm text-red-700">{actionState.error}</p>}
            <button
              type="button"
              onClick={quantityAction === "cart" ? handleAddToCart : handleBuyNow}
              disabled={actionState.working}
              className="mt-5 w-full rounded-lg bg-green-700 py-3 font-semibold text-white disabled:opacity-60"
            >
              {actionState.working
                ? "Please wait..."
                : quantityAction === "cart"
                  ? "Add to Cart"
                  : "Continue to Checkout"}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

export default ProductDetails;
