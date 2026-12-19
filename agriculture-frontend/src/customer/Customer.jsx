import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router";
import {
  apiRequest,
  getProductImageUrl,
  getStoredUser
} from "../api.js";
import CustomerPageLayout from "./CustomerPageLayout.jsx";
import About from "../pages/About.jsx";
import Contact from "../pages/Contact.jsx";

function Customer() {
  const [search, setSearch] = useState("");
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [orders, setOrders] = useState([]);
  const [payments, setPayments] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [summary, setSummary] = useState(null);
  const [shippingAddress, setShippingAddress] = useState(getStoredUser()?.address || "");
  const [paymentMethod, setPaymentMethod] = useState("Cash on Delivery");
  const [loadErrors, setLoadErrors] = useState({});
  const [productLoading, setProductLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [notice, setNotice] = useState("");
  const [operationError, setOperationError] = useState("");
  const location = useLocation();

  const loadProducts = useCallback(async (term = "") => {
    const query = term.trim() ? `?search=${encodeURIComponent(term.trim())}` : "";
    const result = await apiRequest(`/api/products${query}`);
    setProducts(result.products);
    setLoadErrors((previous) => ({ ...previous, products: "" }));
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

  const refreshUser = useCallback(() => {
    const currentUser = getStoredUser();
    setShippingAddress(currentUser?.address || "");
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
  }, [search, loadProducts]);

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
    } catch (error) {
      setOperationError(error.message || "Unable to remove this product.");
    }
  };

  const clearCart = async () => {
    setOperationError("");
    try {
      await apiRequest("/api/cart", { method: "DELETE" });
      setCart([]);
    } catch (error) {
      setOperationError(error.message || "Unable to clear your cart.");
    }
  };

  const placeOrder = async (event) => {
    event.preventDefault();
    setSubmittingOrder(true);
    setOperationError("");
    setNotice("");
    try {
      const result = await apiRequest("/api/orders", {
        method: "POST",
        body: {
          shipping_address: shippingAddress,
          payment_method: paymentMethod
        }
      });
      setNotice(`${result.message} Order #${result.orderId}.`);
      await Promise.all([
        loadCart(),
        loadOrders(),
        loadPayments(),
        loadSummary(),
        refreshRecommendations()
      ]);
    } catch (error) {
      setOperationError(error.message || "Unable to place your order.");
    } finally {
      setSubmittingOrder(false);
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
    <article key={product.id} className="overflow-hidden rounded-xl border border-gray-200 transition hover:-translate-y-1 hover:shadow-lg">
      <Link to={`/product/${product.id}`} className="block">
        {product.image ? (
          <img src={getProductImageUrl(product.image)} alt={product.name} className="h-40 w-full object-cover" />
        ) : (
          <div className="flex h-40 items-center justify-center bg-green-50 text-5xl" aria-hidden="true">🌱</div>
        )}
        <div className="p-4">
          <h3 className="font-bold text-gray-800">{product.name}</h3>
          {showCategory && <p className="mt-1 text-sm text-gray-500">{product.category}</p>}
          <p className="my-2 text-lg font-semibold text-green-700">
            Rs. {Number(product.price).toLocaleString()}/{product.unit}
          </p>
          <p className="text-sm text-gray-500">{product.farmer_name} · {product.location}</p>
        </div>
      </Link>
      <div className="px-4 pb-4">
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
          <div>
            <h1 className="text-2xl font-bold text-green-950">Customer Dashboard</h1>
            <p className="text-gray-500">Welcome back! Shop approved products from local farmers.</p>
          </div>
        </header>

        {operationError && <p role="alert" className="mb-4 rounded-lg bg-red-100 p-3 text-red-800">{operationError}</p>}
        {notice && <p role="status" className="mb-4 rounded-lg bg-green-100 p-3 text-green-800">{notice}</p>}

        <section
          id="dashboard"
          className="mb-8 rounded-2xl bg-linear-to-r from-green-900 to-green-600 p-8 text-white shadow-lg"
        >
          <h2 className="text-3xl font-bold">Fresh from Our Farms!</h2>
          <p className="mt-3 max-w-xl text-green-100">
            Buy approved products currently available from local farmers.
          </p>
          <a href="#products" className="mt-5 inline-block rounded-lg bg-white px-6 py-3 font-semibold text-green-800 hover:bg-green-100">
            Start Shopping →
          </a>
        </section>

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
            <h2 className="mt-2 text-3xl font-bold text-blue-600">{cartCount}</h2>
            {loadErrors.cart && <p role="alert" className="mt-2 text-sm text-red-700">{loadErrors.cart}</p>}
          </div>
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <p className="text-gray-500">Total Spent</p>
            <h2 className="mt-2 text-3xl font-bold text-orange-500">
              {loading ? "…" : `Rs. ${Number(summary?.totalSpent || 0).toLocaleString()}`}
            </h2>
          </div>
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <p className="text-gray-500">Favorite Farmer</p>
            <h2 className="mt-2 text-xl font-bold text-purple-700">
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
              <form onSubmit={placeOrder} className="mt-5 grid gap-4 border-t border-gray-100 pt-5 md:grid-cols-2">
                <label className="text-sm font-semibold text-gray-700">
                  Shipping address
                  <textarea
                    required
                    minLength="5"
                    maxLength="5000"
                    value={shippingAddress}
                    onChange={(event) => setShippingAddress(event.target.value)}
                    rows="3"
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 font-normal"
                  />
                </label>
                <div>
                  <label className="block text-sm font-semibold text-gray-700">
                    Payment method
                    <select
                      value={paymentMethod}
                      onChange={(event) => setPaymentMethod(event.target.value)}
                      className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 font-normal"
                    >
                      <option>Cash on Delivery</option>
                      <option>eSewa</option>
                      <option>Khalti</option>
                      <option>Bank Transfer</option>
                    </select>
                  </label>
                  <p className="mt-2 text-xs text-gray-500">
                    Online payment methods are recorded as pending; payment processing is not configured.
                  </p>
                  <button
                    type="submit"
                    disabled={submittingOrder}
                    className="mt-4 w-full rounded-lg bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800 disabled:opacity-60"
                  >
                    {submittingOrder ? "Placing order..." : "Place order"}
                  </button>
                </div>
              </form>
            </>
          )}
        </section>

        <section id="farmer" className="mb-8 rounded-xl bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-2xl font-bold text-green-950">👨‍🌾 Farmers in the Marketplace</h2>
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

        <section id="orders" className="mb-8 overflow-x-auto rounded-xl bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-2xl font-bold text-green-950">📦 My Orders</h2>
          {loadErrors.orders && <p role="alert" className="mb-3 text-red-700">{loadErrors.orders}</p>}
          {!loadErrors.orders && orders.length === 0 ? (
            <p className="text-gray-600">You have not placed any orders yet.</p>
          ) : (
            <table className="w-full min-w-[900px] text-left">
              <thead className="bg-green-100">
                <tr>
                  <th className="p-3">Order</th>
                  <th className="p-3">Products</th>
                  <th className="p-3">Delivery address</th>
                  <th className="p-3">Amount</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Payment</th>
                  <th className="p-3">Action</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id} className="border-b">
                    <td className="p-3">#{order.id}</td>
                    <td className="p-3">{order.items.map((item) => `${item.name} (${item.quantity} ${item.unit})`).join(", ")}</td>
                    <td className="max-w-sm whitespace-normal p-3">{order.shipping_address}</td>
                    <td className="p-3">Rs. {Number(order.total_amount).toLocaleString()}</td>
                    <td className="p-3">{order.status}</td>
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
          )}
        </section>

        <section id="payments" className="mb-8 rounded-xl bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-2xl font-bold text-green-950">💳 Payments</h2>
          {loadErrors.payments && <p role="alert" className="mb-3 text-red-700">{loadErrors.payments}</p>}
          {!loadErrors.payments && payments.length === 0 ? (
            <p className="text-gray-600">Payments will appear here after you place an order.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left">
                <thead className="bg-green-100">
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
                    <tr key={payment.id} className="border-b">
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
        <footer className="mt-8 py-5 text-center text-gray-500">© 2026 AgriStore. All Rights Reserved.</footer>
      </main>
    </CustomerPageLayout>
  );
}

export default Customer;
