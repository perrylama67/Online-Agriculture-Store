import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import {
  apiRequest,
  getProductImageUrl,
  getStoredUser
} from "../api.js";
import CustomerPageLayout from "./CustomerPageLayout.jsx";
import About from "../pages/About.jsx";
import Contact from "../pages/Contact.jsx";
import customerHeroBanner from "../assets/customer-hero-banner.png";
import { useSiteHeroImage } from "../hooks/useSiteHeroImage.js";

function Customer() {
  const { image: customerHeroImage, isCustom: hasCustomCustomerHero } =
    useSiteHeroImage("customer-dashboard", customerHeroBanner);
  const [search, setSearch] = useState("");
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [orders, setOrders] = useState([]);
  const [payments, setPayments] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loadErrors, setLoadErrors] = useState({});
  const [productLoading, setProductLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [operationError, setOperationError] = useState("");
  const [ratingInvitation, setRatingInvitation] = useState(null);
  const [ratingQueue, setRatingQueue] = useState([]);
  const [ratingIndex, setRatingIndex] = useState(0);
  const [ratingFlowStage, setRatingFlowStage] = useState("");
  const [selectedRating, setSelectedRating] = useState(0);
  const [reviewText, setReviewText] = useState("");
  const [ratingError, setRatingError] = useState("");
  const [ratingSubmitting, setRatingSubmitting] = useState(false);
  const [ratingPromptError, setRatingPromptError] = useState("");
  const ratingDialogRef = useRef(null);
  const location = useLocation();

  const loadProducts = useCallback(async (term = "") => {
    const query = term.trim() ? `?search=${encodeURIComponent(term.trim())}` : "";
    const result = await apiRequest(`/api/products${query}`);
    setProducts(result.products);
    setLoadErrors((previous) => ({ ...previous, products: "" }));
    return result;
  }, []);

  const loadCart = useCallback(async () => {
    const result = await apiRequest("/api/cart");
    setCart(result.items);
    return result;
  }, []);

  const loadOrders = useCallback(async () => {
    const result = await apiRequest("/api/customer/orders");
    setOrders(result.orders);
    return result;
  }, []);

  const loadPayments = useCallback(async () => {
    const result = await apiRequest("/api/customer/payments");
    setPayments(result.payments);
    return result;
  }, []);

  const loadSummary = useCallback(async () => {
    const result = await apiRequest("/api/customer/overview");
    setSummary(result);
    return result;
  }, []);

  const loadRecommendations = useCallback(async () => {
    const result = await apiRequest("/api/customer/recommendations");
    setRecommendations(result.recommendations);
    setLoadErrors((previous) => ({ ...previous, recommendations: "" }));
    return result;
  }, []);

  const refreshRecommendations = useCallback(async () => {
    try {
      await loadRecommendations();
    } catch (error) {
      setLoadErrors((previous) => ({
        ...previous,
        recommendations: error.message || "Unable to load recommendations."
      }));
    }
  }, [loadRecommendations]);

  const closeRatingFlow = useCallback(() => {
    if (ratingSubmitting) return;
    setRatingFlowStage("");
    setRatingInvitation(null);
    setRatingQueue([]);
    setRatingIndex(0);
    setRatingError("");
  }, [ratingSubmitting]);

  const beginRating = useCallback((items) => {
    if (!items.length) return;
    setRatingQueue(items);
    setRatingIndex(0);
    setSelectedRating(Number(items[0].rating) || 0);
    setReviewText(items[0].comment || "");
    setRatingError("");
    setRatingFlowStage("rating");
  }, []);

  const startRatingFromOrder = useCallback((order, item) => {
    beginRating([{
      orderId: order.id,
      orderItemId: item.id,
      productId: item.product_id,
      productName: item.name,
      productImage: item.image,
      farmerName: item.farmer_name,
      quantity: item.quantity,
      unit: item.unit,
      rating: item.review?.rating || 0,
      comment: item.review?.comment || ""
    }]);
  }, [beginRating]);

  useEffect(() => {
    if (ratingFlowStage) return undefined;
    let active = true;
    const checkForInvitation = async () => {
      try {
        const { invitation } = await apiRequest(
          "/api/customer/rating-invitations/next"
        );
        if (active && invitation?.items?.length) {
          setRatingInvitation(invitation);
          setRatingQueue(invitation.items.map((item) => ({
            orderId: invitation.orderId,
            orderItemId: item.order_item_id,
            productId: item.product_id,
            productName: item.product_name,
            productImage: item.product_image,
            farmerName: item.farmer_name,
            quantity: item.quantity,
            unit: item.unit,
            rating: 0,
            comment: ""
          })));
          setRatingFlowStage("invitation");
          setRatingPromptError("");
          void refreshRecommendations();
        }
      } catch (error) {
        if (active) {
          setRatingPromptError(error.message || "Unable to check for completed purchases to rate.");
        }
      }
    };
    checkForInvitation();
    const interval = window.setInterval(checkForInvitation, 30000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [ratingFlowStage, refreshRecommendations]);

  useEffect(() => {
    if (!ratingFlowStage) return undefined;
    const focusableElements = () => ratingDialogRef.current?.querySelectorAll(
      'button:not([disabled]), textarea:not([disabled])'
    ) || [];
    focusableElements()[0]?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !ratingSubmitting) {
        event.preventDefault();
        closeRatingFlow();
        return;
      }
      if (event.key !== "Tab") return;
      const elements = [...focusableElements()];
      if (!elements.length) return;
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [closeRatingFlow, ratingFlowStage, ratingSubmitting]);

  const advanceRatingQueue = useCallback(() => {
    const nextIndex = ratingIndex + 1;
    if (nextIndex >= ratingQueue.length) {
      closeRatingFlow();
      return;
    }
    const nextItem = ratingQueue[nextIndex];
    setRatingIndex(nextIndex);
    setSelectedRating(Number(nextItem.rating) || 0);
    setReviewText(nextItem.comment || "");
    setRatingError("");
    setRatingFlowStage("rating");
  }, [closeRatingFlow, ratingIndex, ratingQueue]);

  const submitRating = async () => {
    const item = ratingQueue[ratingIndex];
    if (!item || !selectedRating || ratingSubmitting) return;
    setRatingSubmitting(true);
    setRatingError("");
    try {
      const { review } = await apiRequest("/api/ratings", {
        method: "POST",
        body: {
          orderItemId: item.orderItemId,
          rating: selectedRating,
          comment: reviewText
        }
      });
      setRatingQueue((previous) => previous.map((entry, index) =>
        index === ratingIndex
          ? { ...entry, rating: review.rating, comment: review.comment || "" }
          : entry
      ));
      setOrders((previous) => previous.map((order) => order.id !== item.orderId
        ? order
        : {
          ...order,
          items: order.items.map((orderItem) => orderItem.id !== item.orderItemId
            ? orderItem
            : {
              ...orderItem,
              review: {
                id: review.id,
                rating: Number(review.rating),
                comment: review.comment || ""
              }
            })
        }));
      setRatingFlowStage("thank-you");
      void refreshRecommendations();
    } catch (error) {
      setRatingError(error.message || "Unable to submit your rating. Please try again.");
    } finally {
      setRatingSubmitting(false);
    }
  };

  const refreshUser = useCallback(() => {
    getStoredUser();
  }, []);

  useEffect(() => {
    const sectionId = decodeURIComponent(location.hash.slice(1));
    if (!sectionId) {
      return undefined;
    }

    const frame = requestAnimationFrame(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth" });
    });
    return () => cancelAnimationFrame(frame);
  }, [location.hash, location.pathname]);

  useEffect(() => {
    window.addEventListener("profile-change", refreshUser);
    window.addEventListener("auth-change", refreshUser);
    return () => {
      window.removeEventListener("profile-change", refreshUser);
      window.removeEventListener("auth-change", refreshUser);
    };
  }, [refreshUser]);

  useEffect(() => {
    let active = true;
    const resources = [
      ["cart", loadCart, setCart, "items"],
      ["orders", loadOrders, setOrders, "orders"],
      ["payments", loadPayments, setPayments, "payments"],
      ["summary", loadSummary, setSummary, null],
      ["recommendations", loadRecommendations, setRecommendations, "recommendations"]
    ];

    Promise.allSettled(resources.map(([, load]) => load()))
      .then((results) => {
        if (!active) return;
        const errors = {};
        results.forEach((result, index) => {
          const [name, , setter, dataKey] = resources[index];
          if (result.status === "fulfilled") {
            setter(dataKey ? result.value[dataKey] : result.value);
          } else {
            errors[name] = result.reason.message || `Unable to load ${name}.`;
          }
        });
        setLoadErrors(errors);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [loadCart, loadOrders, loadPayments, loadRecommendations, loadSummary]);

  useEffect(() => {
    let active = true;
    loadProducts(search)
      .then(({ searchTracked }) => {
        if (active && searchTracked) void refreshRecommendations();
      })
      .catch((error) => {
        if (active) setLoadErrors((previous) => ({
          ...previous,
          products: error.message || "Unable to load products."
        }));
      })
      .finally(() => {
        if (active) setProductLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, loadProducts, refreshRecommendations]);

  const cartCount = useMemo(
    () => cart.reduce((total, item) => total + Number(item.quantity), 0),
    [cart]
  );
  const cartTotal = useMemo(
    () => cart.reduce((total, item) => total + Number(item.price) * Number(item.quantity), 0),
    [cart]
  );
  const farmers = useMemo(() => {
    const uniqueFarmers = new Map();
    products.forEach((product) => {
      if (!uniqueFarmers.has(product.farmer_id)) {
        uniqueFarmers.set(product.farmer_id, {
          id: product.farmer_id,
          name: product.farmer_name,
          location: product.location
        });
      }
    });
    return [...uniqueFarmers.values()];
  }, [products]);

  const addToCart = async (product) => {
    setOperationError("");
    setNotice("");
    try {
      await apiRequest("/api/cart/items", {
        method: "POST",
        body: { productId: product.id, quantity: 1 }
      });
      await loadCart();
      await refreshRecommendations();
      setNotice(`${product.name} added to your cart.`);
    } catch (error) {
      setOperationError(error.message || "Unable to add this product to your cart.");
    }
  };

  const removeFromCart = async (productId) => {
    setOperationError("");
    try {
      await apiRequest(`/api/cart/items/${productId}`, { method: "DELETE" });
      await loadCart();
      await refreshRecommendations();
    } catch (error) {
      setOperationError(error.message || "Unable to remove this product.");
    }
  };

  const clearCart = async () => {
    setOperationError("");
    try {
      await apiRequest("/api/cart", { method: "DELETE" });
      setCart([]);
      await refreshRecommendations();
    } catch (error) {
      setOperationError(error.message || "Unable to clear your cart.");
    }
  };

  const cancelOrder = async (orderId) => {
    setOperationError("");
    try {
      await apiRequest(`/api/orders/${orderId}/cancel`, { method: "PUT" });
      await Promise.all([loadOrders(), loadSummary(), refreshRecommendations()]);
      setNotice(`Order #${orderId} was cancelled.`);
    } catch (error) {
      setOperationError(error.message || "Unable to cancel this order.");
    }
  };

  const renderProductCard = (product, showCategory = false) => (
    <article key={product.id} className="flex h-full flex-col overflow-hidden rounded-xl border border-gray-200 transition hover:-translate-y-1 hover:shadow-lg">
      <Link to={`/product/${product.id}`} className="flex flex-col">
        {product.image ? (
          <img src={getProductImageUrl(product.image)} alt={product.name} className="h-40 w-full object-cover" />
        ) : (
          <div className="flex h-40 items-center justify-center bg-green-50 text-5xl" aria-hidden="true">🌱</div>
        )}
        <div className="p-4">
          <h3 className="font-bold text-gray-800">{product.name}</h3>
          {showCategory && <p className="mt-1 text-sm text-gray-500">{product.category}</p>}
          {Number(product.rating_count) > 0 && (
            <p className="mt-1 text-sm text-amber-700">
              ★ {Number(product.average_rating).toFixed(1)} · {Number(product.rating_count)} rating{Number(product.rating_count) === 1 ? "" : "s"}
            </p>
          )}
          <p className="my-2 text-lg font-semibold text-green-700">
            Rs. {Number(product.price).toLocaleString()}/{product.unit}
          </p>
          <p className="text-sm text-gray-500">{product.farmer_name} · {product.location}</p>
        </div>
      </Link>
      <div className="mt-auto px-4 pb-4">
        <button
          type="button"
          onClick={() => addToCart(product)}
          className="w-full rounded-lg bg-green-700 py-2 font-semibold text-white hover:bg-green-800"
        >
          🛒 Add to Cart
        </button>
      </div>
    </article>
  );

  return (
    <CustomerPageLayout>
      <main className="w-full p-4 md:p-8">
        <header className="mb-6">
          <section
            id="dashboard"
            aria-label="Fresh from Our Farms"
            className={`relative mb-8 w-full overflow-hidden rounded-2xl shadow-lg ${
              hasCustomCustomerHero
                ? "flex min-h-52 items-center bg-cover bg-center p-8 text-white"
                : "aspect-[1072/256] min-h-40 bg-cover bg-left md:min-h-0"
            }`}
            style={{ backgroundImage: `url(${customerHeroImage})` }}
          >
            {hasCustomCustomerHero ? (
              <>
                <div aria-hidden="true" className="absolute inset-0 bg-black/30" />
                <div className="relative z-10">
                  <h2 className="text-3xl font-bold">Fresh from Our Farms!</h2>
                  <p className="mt-3 max-w-xl text-green-100">
                    Buy approved products currently available from local farmers.
                  </p>
                  <a href="#products" className="mt-5 inline-block rounded-lg bg-white px-6 py-3 font-semibold text-green-800 hover:bg-green-100">
                    Start Shopping
                  </a>
                </div>
              </>
            ) : (
              <>
                <h2 className="sr-only">Fresh from Our Farms!</h2>
                <p className="sr-only">Buy approved products currently available from local farmers.</p>
                <a
                  href="#products"
                  aria-label="Start Shopping"
                  className="absolute left-[10%] top-[58%] h-[19%] w-[30%] rounded-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-green-700 md:left-[5%] md:w-[15%]"
                >
                  <span className="sr-only">Start Shopping</span>
                </a>
              </>
            )}
          </section>
        </header>

        {operationError && <p role="alert" className="mb-4 rounded-lg bg-red-100 p-3 text-red-800">{operationError}</p>}
        {notice && <p role="status" className="mb-4 rounded-lg bg-green-100 p-3 text-green-800">{notice}</p>}

        <section className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <p className="text-gray-500">Total Orders</p>
            <h2 className="mt-2 text-3xl font-bold text-green-700">
              {loading ? "…" : summary?.totalOrders ?? "—"}
            </h2>
            {loadErrors.summary && <p role="alert" className="mt-2 text-sm text-red-700">{loadErrors.summary}</p>}
          </div>
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <p className="text-gray-500">Cart Items</p>
            <h2 className="mt-2 text-3xl font-bold text-green-700">{cartCount}</h2>
            {loadErrors.cart && <p role="alert" className="mt-2 text-sm text-red-700">{loadErrors.cart}</p>}
          </div>
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <p className="text-gray-500">Total Spent</p>
            <h2 className="mt-2 text-3xl font-bold text-green-700">
              {loading ? "…" : `Rs. ${Number(summary?.totalSpent || 0).toLocaleString()}`}
            </h2>
          </div>
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <p className="text-gray-500">Favorite Farmer</p>
            <h2 className="mt-2 text-xl font-bold text-green-700">
              {loading ? "…" : summary?.favoriteFarmer || "—"}
            </h2>
          </div>
        </section>

        <section className="mb-8 rounded-xl bg-white p-6 shadow-sm">
          <h2 className="mb-6 text-2xl font-bold text-green-950">Recommended Products For You</h2>
          {loading && <p className="py-6 text-center text-gray-500">Loading recommendations...</p>}
          {loadErrors.recommendations && (
            <p role="alert" className="mb-4 text-red-700">{loadErrors.recommendations}</p>
          )}
          {!loading && !loadErrors.recommendations && recommendations.length === 0 && (
            <p className="py-6 text-center text-gray-500">
              Recommendations will appear as products receive customer orders or ratings.
            </p>
          )}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {recommendations.map((product) => renderProductCard(product, true))}
          </div>
        </section>

        <section id="products" className="mb-8 rounded-xl bg-white p-6 shadow-sm">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-2xl font-bold text-green-950">🥬 Our Products</h2>
            <label>
              <span className="sr-only">Search products</span>
              <input
                type="search"
                placeholder="Search products..."
                value={search}
                onChange={(event) => {
                  setProductLoading(true);
                  setSearch(event.target.value);
                }}
                className="w-full rounded-lg border border-gray-300 px-4 py-2 outline-none focus:border-green-600 sm:w-64"
              />
            </label>
          </div>
          {productLoading && <p className="py-6 text-center text-gray-500">Loading products...</p>}
          {loadErrors.products && <p role="alert" className="mb-4 text-red-700">{loadErrors.products}</p>}
          {!productLoading && !loadErrors.products && products.length === 0 && (
            <p className="py-6 text-center text-gray-500">No published products are available yet.</p>
          )}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((product) => renderProductCard(product))}
          </div>
        </section>

        <section id="cart" className="mb-8 scroll-mt-4 rounded-xl bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-2xl font-bold text-green-950">My Shopping Cart</h2>
          {loadErrors.cart && <p role="alert" className="mb-3 text-red-700">{loadErrors.cart}</p>}
          {cart.length === 0 ? (
            <p className="text-gray-600">Your shopping cart is currently empty.</p>
          ) : (
            <>
              <ul className="divide-y divide-gray-100">
                {cart.map((item) => (
                  <li key={item.product_id} className="flex flex-wrap items-center justify-between gap-4 py-3">
                    <span>{item.name} — Rs. {Number(item.price).toLocaleString()}/{item.unit} × {Number(item.quantity)}</span>
                    <button type="button" onClick={() => removeFromCart(item.product_id)} className="text-sm font-semibold text-red-700 hover:underline">
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
                <p className="font-semibold">Total: Rs. {cartTotal.toLocaleString()}</p>
                <button type="button" onClick={clearCart} className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold hover:bg-gray-50">
                  Clear cart
                </button>
              </div>
              <Link to="/customer/checkout" className="mt-5 inline-flex w-full justify-center rounded-lg bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800">
                Continue to Checkout
              </Link>
            </>
          )}
        </section>

        <section id="farmer" className="mb-8 rounded-xl bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-2xl font-bold text-green-950">Farmers in the Marketplace</h2>
          {farmers.length === 0 ? (
            <p className="text-gray-600">Farmer details will appear when published products are available.</p>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {farmers.map((farmer) => (
                <li key={farmer.id} className="rounded-xl border border-gray-200 p-4">
                  <h3 className="font-bold">{farmer.name}</h3>
                  <p className="mt-1 text-sm text-gray-600">{farmer.location}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section id="orders" className="mb-8 rounded-xl bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-2xl font-bold text-green-950">My Orders</h2>
          {loadErrors.orders && <p role="alert" className="mb-3 text-red-700">{loadErrors.orders}</p>}
          {!loadErrors.orders && orders.length === 0 ? (
            <p className="text-gray-600">You have not placed any orders yet.</p>
          ) : (
            <div className="overflow-x-auto rounded-lg shadow-sm">
              <table className="w-full min-w-225 border-collapse text-left text-sm">
                <thead className="bg-green-800 text-white">
                  <tr>
                    <th className="p-3">Order</th>
                    <th className="p-3">Products</th>
                    <th className="p-3">Amount</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Payment</th>
                    <th className="p-3">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id} className="border-b border-gray-200 last:border-b-0">
                      <td className="p-3">#{order.id}</td>
                      <td className="p-3">
                        <div className="space-y-2">
                          {order.items.map((item) => (
                            <div key={item.id} className="flex flex-wrap items-center gap-2">
                              <span>{item.name} ({item.quantity} {item.unit})</span>
                              {order.status === "Completed" && order.payment?.status === "Paid" && (
                                item.review ? (
                                  <button
                                    type="button"
                                    onClick={() => startRatingFromOrder(order, item)}
                                    className="rounded-md px-2 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-50"
                                  >
                                    ⭐ Your Rating: {item.review.rating}/5 · Edit
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => startRatingFromOrder(order, item)}
                                    className="rounded-md px-2 py-1 text-xs font-semibold text-green-800 hover:bg-green-50"
                                  >
                                    ⭐ Rate Product
                                  </button>
                                )
                              )}
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="p-3">Rs. {Number(order.total_amount).toLocaleString()}</td>
                      <td className="p-3">{order.status === "Completed" ? "Product Sold Successfully" : order.status}</td>
                      <td className="p-3">{order.payment?.status || "Pending"}</td>
                      <td className="p-3">
                        {order.status === "Pending" && (
                          <button type="button" onClick={() => cancelOrder(order.id)} className="text-sm font-semibold text-red-700 underline">
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section id="payments" className="mb-8 rounded-xl bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-2xl font-bold text-green-950">Payments</h2>
          {loadErrors.payments && <p role="alert" className="mb-3 text-red-700">{loadErrors.payments}</p>}
          {!loadErrors.payments && payments.length === 0 ? (
            <p className="text-gray-600">Payments will appear here after you place an order.</p>
          ) : (
            <div className="overflow-x-auto rounded-lg shadow-sm">
              <table className="w-full min-w-135 border-collapse text-left text-sm">
                <thead className="bg-green-800 text-white">
                  <tr>
                    <th className="p-3">Order</th>
                    <th className="p-3">Method</th>
                    <th className="p-3">Amount</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={payment.id} className="border-b border-gray-200 last:border-b-0">
                      <td className="p-3">#{payment.order_id}</td>
                      <td className="p-3">{payment.payment_method}</td>
                      <td className="p-3">Rs. {Number(payment.amount).toLocaleString()}</td>
                      <td className="p-3">{payment.payment_status}</td>
                      <td className="p-3">{new Date(payment.payment_date).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section id="about" className="mb-8 scroll-mt-4 rounded-xl bg-white shadow-sm"><About /></section>
        <section id="contact" className="mb-8 scroll-mt-4 rounded-xl bg-white shadow-sm"><Contact /></section>
        {ratingPromptError && (
          <p role="alert" className="mb-4 rounded-lg bg-red-100 p-3 text-red-800">
            {ratingPromptError}
          </p>
        )}
        <footer className="mt-8 py-5 text-center text-gray-500">© 2026 AgriStore. All Rights Reserved.</footer>
      </main>
      {ratingFlowStage && (
        <div
          className="rating-modal-backdrop fixed inset-0 z-70 flex items-center justify-center bg-black/55 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !ratingSubmitting) closeRatingFlow();
          }}
        >
          <section
            ref={ratingDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="rating-dialog-title"
            key={`${ratingFlowStage}-${ratingIndex}`}
            className="rating-modal-panel max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-8"
          >
            {ratingFlowStage === "invitation" && (
              <>
                <h2 id="rating-dialog-title" className="text-2xl font-bold text-green-950">
                  ⭐ Rate Your Purchase
                </h2>
                <p className="mt-4 leading-relaxed text-gray-700">
                  Thank you for purchasing from our Agriculture Store! 🌱 Would you like to rate the products you purchased?
                  Your feedback helps other customers discover quality agricultural products and helps us improve your future product recommendations.
                </p>
                <p className="mt-3 text-sm text-gray-600">Order #{ratingInvitation?.orderId} · {ratingQueue.length} product{ratingQueue.length === 1 ? "" : "s"}</p>
                <div className="mt-7 flex flex-col-reverse justify-end gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={closeRatingFlow}
                    className="rounded-lg border border-gray-300 px-5 py-3 font-semibold text-gray-700 hover:bg-gray-50"
                  >
                    No, Maybe Later
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRatingIndex(0);
                      setSelectedRating(Number(ratingQueue[0]?.rating) || 0);
                      setReviewText(ratingQueue[0]?.comment || "");
                      setRatingFlowStage("rating");
                    }}
                    className="rounded-lg bg-green-700 px-5 py-3 font-semibold text-white hover:bg-green-800"
                  >
                    Yes, Rate Products ⭐
                  </button>
                </div>
              </>
            )}
            {ratingFlowStage === "rating" && ratingQueue[ratingIndex] && (
              <>
                <div className="flex items-start gap-4">
                  {ratingQueue[ratingIndex].productImage ? (
                    <img
                      src={getProductImageUrl(ratingQueue[ratingIndex].productImage)}
                      alt=""
                      className="h-20 w-20 rounded-xl object-cover"
                    />
                  ) : (
                    <div className="flex h-20 w-20 items-center justify-center rounded-xl bg-green-50 text-3xl" aria-hidden="true">🌱</div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h2 id="rating-dialog-title" className="text-2xl font-bold text-green-950">Rate Your Product</h2>
                    <p className="mt-1 font-semibold text-gray-800">{ratingQueue[ratingIndex].productName}</p>
                    <p className="text-sm text-gray-600">Farmer: {ratingQueue[ratingIndex].farmerName}</p>
                  </div>
                  <button
                    type="button"
                    aria-label="Close rating"
                    onClick={closeRatingFlow}
                    className="text-2xl leading-none text-gray-500 hover:text-gray-800"
                  >
                    ×
                  </button>
                </div>
                {ratingQueue.length > 1 && (
                  <p className="mt-4 text-sm font-medium text-gray-600">
                    Product {ratingIndex + 1} of {ratingQueue.length} · Order #{ratingQueue[ratingIndex].orderId}
                  </p>
                )}
                <fieldset className="mt-6">
                  <legend className="font-semibold text-gray-800">How would you rate this product?</legend>
                  <div className="mt-2 flex gap-1" role="group" aria-label="Choose a rating from 1 to 5 stars">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={value}
                        type="button"
                        aria-label={`${value} star${value === 1 ? "" : "s"}`}
                        aria-pressed={selectedRating === value}
                        onClick={() => setSelectedRating(value)}
                        className={`text-4xl leading-none transition hover:scale-110 ${value <= selectedRating ? "text-amber-400" : "text-gray-300"}`}
                      >
                        {value <= selectedRating ? "★" : "☆"}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1 min-h-5 text-sm text-gray-600" aria-live="polite">
                    {["", "Poor", "Fair", "Good", "Very Good", "Excellent"][selectedRating]}
                  </p>
                </fieldset>
                <label htmlFor="product-review" className="mt-4 block font-semibold text-gray-800">
                  Optional Review
                </label>
                <textarea
                  id="product-review"
                  value={reviewText}
                  onChange={(event) => setReviewText(event.target.value)}
                  maxLength={2000}
                  rows={4}
                  placeholder="Share your experience with this product..."
                  className="mt-2 w-full resize-y rounded-lg border border-gray-300 p-3 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100"
                />
                {ratingError && <p role="alert" className="mt-3 rounded-lg bg-red-100 p-3 text-sm text-red-800">{ratingError}</p>}
                <div className="mt-6 flex flex-col-reverse justify-end gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={advanceRatingQueue}
                    disabled={ratingSubmitting}
                    className="rounded-lg border border-gray-300 px-5 py-3 font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                  >
                    Skip
                  </button>
                  <button
                    type="button"
                    onClick={submitRating}
                    disabled={!selectedRating || ratingSubmitting}
                    className="rounded-lg bg-green-700 px-5 py-3 font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {ratingSubmitting ? "Submitting..." : "Submit Rating"}
                  </button>
                </div>
              </>
            )}
            {ratingFlowStage === "thank-you" && (
              <div className="text-center">
                <h2 id="rating-dialog-title" className="text-2xl font-bold text-green-950">
                Thank You for Your Feedback!
                </h2>
                <p className="mt-4 leading-relaxed text-gray-700">
                  Your rating has been submitted successfully! Thank you for helping us improve our Agriculture Store.
                  Your feedback helps other customers discover better products and contributes to more personalized recommendations.
                </p>
                <button
                  type="button"
                  onClick={advanceRatingQueue}
                  className="mt-7 rounded-lg bg-green-700 px-6 py-3 font-semibold text-white hover:bg-green-800"
                >
                  Done
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </CustomerPageLayout>
  );
}

export default Customer;
