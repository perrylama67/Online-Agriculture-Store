import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router";
import { apiRequest, getProductImageUrl, getStoredUser } from "../api.js";
import Sidebar from "./SideBar";

const money = (amount) => `Rs. ${Number(amount || 0).toLocaleString("en-IN")}`;

function Card({ title, subtitle, children, id }) {
  return (
    <section id={id} className="scroll-mt-4 rounded-2xl border border-gray-200 bg-white p-6">
      <h2 className="text-lg font-bold">{title}</h2>
      {subtitle && <p className="mb-4 text-sm text-gray-600">{subtitle}</p>}
      {children}
    </section>
  );
}

function FarmerDashboard() {
  const [overview, setOverview] = useState(null);
  const [orders, setOrders] = useState([]);
  const [cart, setCart] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [marketplaceSearch, setMarketplaceSearch] = useState("");
  const [marketplaceCategory, setMarketplaceCategory] = useState("");
  const [notifications, setNotifications] = useState([]);
  const [user, setUser] = useState(getStoredUser);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState("");
  const [updatingProductId, setUpdatingProductId] = useState(null);
  const [completionOrder, setCompletionOrder] = useState(null);
  const [cashReceivedConfirmed, setCashReceivedConfirmed] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const location = useLocation();

  const loadCart = useCallback(async () => {
    const result = await apiRequest("/api/cart");
    setCart(result.items);
    return result;
  }, []);

  const loadOverview = useCallback(async () => {
    const result = await apiRequest("/api/farmer/overview");
    setOverview(result);
    return result;
  }, []);

  const loadOrders = useCallback(async () => {
    const result = await apiRequest("/api/farmer/orders");
    setOrders(result.orders);
    return result;
  }, []);

  const loadNotifications = useCallback(async () => {
    const result = await apiRequest("/api/notifications");
    setNotifications(result.notifications);
    return result;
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
    const refreshUser = () => setUser(getStoredUser());
    window.addEventListener("profile-change", refreshUser);
    window.addEventListener("auth-change", refreshUser);
    return () => {
      window.removeEventListener("profile-change", refreshUser);
      window.removeEventListener("auth-change", refreshUser);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const resources = [
      ["overview", loadOverview, setOverview, "products"],
      ["orders", loadOrders, setOrders, "orders"],
      ["cart", loadCart, setCart, "items"],
      ["catalog", () => apiRequest("/api/products"), setCatalog, "products"],
      ["notifications", loadNotifications, setNotifications, "notifications"]
    ];
    Promise.allSettled(resources.map(([, load]) => load()))
      .then((results) => {
        if (!active) return;
        const nextErrors = {};
        results.forEach((result, index) => {
          const [name, , setter, dataKey] = resources[index];
          if (result.status === "fulfilled") {
            if (name === "overview") {
              setOverview(result.value);
            } else {
              setter(result.value[dataKey]);
            }
          } else {
            nextErrors[name] = result.reason.message || `Unable to load ${name}.`;
          }
        });
        setErrors(nextErrors);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadCart, loadNotifications, loadOrders, loadOverview]);

  const weeklyTotal = useMemo(
    () => (overview?.weeklySales || []).reduce((total, day) => total + day.sold + day.received, 0),
    [overview]
  );
  const pendingProducts = (overview?.products || []).filter(
    (product) => product.approval_status === "Pending"
  );
  const cartTotal = cart.reduce(
    (total, item) => total + Number(item.price) * Number(item.quantity),
    0
  );
  const completionNeedsCashConfirmation = completionOrder?.payment?.method === "Cash at Pickup" &&
    completionOrder?.payment?.status !== "Paid";
  const completionNeedsOnlinePayment = completionOrder &&
    completionOrder.payment?.method !== "Cash at Pickup" &&
    completionOrder.payment?.status !== "Paid";
  const farmerId = user?.id;
  const otherFarmerProducts = useMemo(
    () => farmerId == null
      ? []
      : catalog.filter((product) => product.farmer_id != null && String(product.farmer_id) !== String(farmerId)),
    [catalog, farmerId]
  );
  const marketplaceProducts = useMemo(() => {
    const searchTerm = marketplaceSearch.trim().toLowerCase();
    return otherFarmerProducts.filter((product) => {
      if (marketplaceCategory && product.category !== marketplaceCategory) return false;
      return !searchTerm || [
        product.name,
        product.category,
        product.description,
        product.farmer_name,
        product.location
      ].some((value) => String(value || "").toLowerCase().includes(searchTerm));
    });
  }, [marketplaceCategory, marketplaceSearch, otherFarmerProducts]);
  const marketplaceCategories = useMemo(
    () => [...new Set(otherFarmerProducts
      .map((product) => product.category)
      .filter(Boolean))].sort((first, second) => first.localeCompare(second)),
    [otherFarmerProducts]
  );

  const addToCart = async (product) => {
    setNotice("");
    setErrors((previous) => ({ ...previous, operation: "" }));
    try {
      await apiRequest("/api/cart/items", {
        method: "POST",
        body: { productId: product.id, quantity: 1 }
      });
      await loadCart();
      setNotice(`${product.name} added to your supply cart.`);
    } catch (error) {
      setErrors((previous) => ({
        ...previous,
        operation: error.message || "Unable to add this product to your cart."
      }));
    }
  };

  const removeProduct = async (product) => {
    setUpdatingProductId(product.id);
    setErrors((previous) => ({ ...previous, operation: "" }));
    try {
      await apiRequest(`/api/farmer/products/${product.id}`, { method: "DELETE" });
      await loadOverview();
      setNotice(`${product.name} deleted.`);
    } catch (error) {
      setErrors((previous) => ({
        ...previous,
        operation: error.message || "Unable to delete this product."
      }));
    } finally {
      setUpdatingProductId(null);
    }
  };

  const markNotificationsRead = async () => {
    try {
      await apiRequest("/api/notifications/read-all", { method: "PUT" });
      setNotifications((previous) => previous.map((item) => ({ ...item, is_read: 1 })));
      window.dispatchEvent(new Event("notifications-change"));
    } catch (error) {
      setErrors((previous) => ({
        ...previous,
        notifications: error.message || "Unable to update notifications."
      }));
    }
  };

  const updateOrderStatus = async (orderId, status, options = {}) => {
    setErrors((previous) => ({ ...previous, operation: "" }));
    setUpdatingOrderId(orderId);
    try {
      await apiRequest(`/api/farmer/orders/${orderId}/status`, {
        method: "PUT",
        body: { status, ...options }
      });
      await Promise.all([loadOrders(), loadOverview(), loadNotifications()]);
      setNotice(status === "Completed"
        ? `Order #${orderId}: Product Sold Successfully.`
        : `Order #${orderId} updated to ${status}.`);
      setCompletionOrder(null);
      setCashReceivedConfirmed(false);
    } catch (error) {
      setErrors((previous) => ({
        ...previous,
        operation: error.message || "Unable to update the order."
      }));
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const cards = [
    { label: "Sales this month", value: loading ? "…" : money(overview?.monthlySales) },
    { label: "Income received", value: loading ? "…" : money(overview?.incomeReceived) },
    { label: "Payments pending", value: loading ? "…" : money(overview?.paymentsPending) },
    { label: "Low stock items", value: loading ? "…" : overview?.lowStockItems ?? "—" }
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#F3F5EE] text-gray-900 lg:flex-row">
      <Sidebar />
      <main id="farmer-home" className="min-w-0 flex-1 space-y-6 p-4 sm:p-8">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Namaste, {user?.name || "Farmer"}</h1>
            <p className="text-sm text-gray-600">Your products, orders, and earnings from the marketplace.</p>
          </div>
        </header>

        {errors.overview && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{errors.overview}</p>}
        {errors.orders && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{errors.orders}</p>}
        {errors.operation && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{errors.operation}</p>}
        {notice && <p role="status" className="rounded-lg bg-green-50 p-3 text-green-800">{notice}</p>}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => (
            <div key={card.label} className="rounded-2xl border border-gray-200 bg-white p-5">
              <p className="text-sm text-gray-600">{card.label}</p>
              <p className="mt-2 text-2xl font-bold">{card.value}</p>
            </div>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Card title="Sales and income" subtitle="Recorded order totals for the last seven days">
              {weeklyTotal === 0 ? (
                <p className="py-10 text-center text-sm text-gray-500">No sales recorded in the last seven days.</p>
              ) : (
                <div className="flex h-48 items-end gap-3">
                  {(overview?.weeklySales || []).map((day) => {
                    const maxValue = Math.max(...overview.weeklySales.map((item) => item.sold + item.received), 1);
                    return (
                      <div key={day.day} className="flex flex-1 flex-col items-center gap-1">
                        <div className="flex h-40 w-full items-end gap-1">
                          <div
                            className="w-1/2 rounded-t bg-green-700"
                            style={{ height: `${(day.sold / maxValue) * 100}%` }}
                            title={`Sales: ${money(day.sold)}`}
                          />
                          <div
                            className="w-1/2 rounded-t bg-amber-500"
                            style={{ height: `${(day.received / maxValue) * 100}%` }}
                            title={`Payments received: ${money(day.received)}`}
                          />
                        </div>
                        <span className="text-xs text-gray-600">{day.day}</span>
                      </div>
                    );
                  })}
                </div>
              )}
              {weeklyTotal > 0 && (
                <div className="mt-3 flex gap-5 text-sm text-gray-600">
                  <span><span className="mr-2 inline-block h-3 w-3 rounded bg-green-700" />Sales</span>
                  <span><span className="mr-2 inline-block h-3 w-3 rounded bg-amber-500" />Paid</span>
                </div>
              )}
            </Card>
          </div>

          <Card title="Payments" subtitle="Payment records created from customer orders">
            <p className="text-sm text-gray-600">
              Farmers can confirm Cash at Pickup only after receiving payment. Other payment types must already be verified before an order can be completed.
            </p>
            {errors.overview && <p role="alert" className="mt-3 text-sm text-red-700">{errors.overview}</p>}
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <Card title="Add a product">
            <p className="text-sm text-gray-600">Create a product listing with its image and inventory details.</p>
            <Link
              to="/farmer/AddProduct"
              className="mt-4 inline-flex rounded-lg bg-green-700 px-5 py-3 text-sm font-semibold text-white hover:bg-green-800"
            >
              + Add Product
            </Link>
          </Card>
          <div className="lg:col-span-2">
            <Card title="Recent payments">
              {overview?.recentPayments?.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[480px] text-left text-sm">
                    <thead className="border-b text-gray-600">
                      <tr><th className="py-2">Customer</th><th>Amount</th><th>Method</th><th>Status</th></tr>
                    </thead>
                    <tbody>
                      {overview.recentPayments.map((payment) => (
                        <tr key={`${payment.orderId}-${payment.date}`} className="border-b last:border-0">
                          <td className="py-3 font-semibold">{payment.customer}</td>
                          <td>{money(payment.amount)}</td>
                          <td className="text-gray-600">{payment.method}</td>
                          <td>{payment.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="py-6 text-sm text-gray-500">No payment records yet.</p>
              )}
            </Card>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Card id="farmer-products" title="My Products" subtitle="New and edited products are hidden from shoppers until approved.">
              {loading && <p className="py-4 text-gray-500">Loading your products...</p>}
              {errors.overview && <p role="alert" className="py-2 text-red-700">{errors.overview}</p>}
              {!loading && !errors.overview && overview?.products?.length === 0 && (
                <p className="py-6 text-center text-gray-600">No products available. Start by adding your first product.</p>
              )}
              {overview?.products?.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead className="border-b text-gray-600">
                      <tr><th className="py-2">Product</th><th>Price</th><th>Stock</th><th>Approval</th><th>Action</th></tr>
                    </thead>
                    <tbody>
                      {overview.products.map((product) => (
                        <tr key={product.id} className="border-b last:border-0">
                          <td className="py-3">
                            <div className="flex items-center gap-3">
                              {product.image && <img src={getProductImageUrl(product.image)} alt="" className="h-12 w-12 rounded-lg object-cover" />}
                              <div>
                                <Link
                                  to={`/product/${product.id}`}
                                  className="font-semibold text-green-800 hover:underline"
                                >
                                  {product.name}
                                </Link>
                                <p className="text-xs text-gray-500">{product.category}</p>
                              </div>
                            </div>
                          </td>
                          <td>{money(product.price)} / {product.unit}</td>
                          <td>{Number(product.quantity)} · {product.stockStatus}</td>
                          <td>
                            <span className={`rounded-full px-2 py-1 text-xs font-semibold ${
                              product.approval_status === "Approved"
                                ? "bg-green-100 text-green-800"
                                : product.approval_status === "Rejected"
                                  ? "bg-red-100 text-red-700"
                                  : "bg-amber-100 text-amber-800"
                            }`}>{product.approval_status}</span>
                            {product.approval_reason && <p className="mt-1 max-w-48 text-xs text-red-700">{product.approval_reason}</p>}
                          </td>
                          <td>
                            <div className="flex gap-2">
                              <Link to={`/farmer/AddProduct?edit=${product.id}`} className="font-semibold text-green-800 underline">Edit</Link>
                              <button
                                type="button"
                                disabled={updatingProductId === product.id}
                                onClick={() => removeProduct(product)}
                                className="font-semibold text-red-700 underline disabled:opacity-50"
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>

          <Card id="farmer-requests" title="Product Requests" subtitle="Review status for listings submitted to the administrator.">
            {pendingProducts.length === 0 ? (
              <p className="text-sm text-gray-500">No products are awaiting review.</p>
            ) : (
              <ul className="space-y-3">
                {pendingProducts.map((product) => (
                  <li key={product.id} className="rounded-lg bg-amber-50 p-3 text-sm">
                    <p className="font-semibold">{product.name}</p>
                    <p className="mt-1 text-amber-800">Awaiting approval</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Card id="farmer-orders" title="Orders for My Products">
              {errors.orders && <p role="alert" className="mb-3 text-red-700">{errors.orders}</p>}
              {!errors.orders && orders.length === 0 ? (
                <p className="py-4 text-sm text-gray-500">No orders for your products yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-sm">
                    <thead className="border-b text-gray-600">
                      <tr><th className="py-2">Order</th><th>Customer</th><th>Products</th><th>Amount</th><th>Status</th><th>Payment</th><th>Actions</th></tr>
                    </thead>
                    <tbody>
                      {orders.map((order) => (
                        <tr key={order.id} className="border-b last:border-0">
                          <td className="py-3">#{order.id}</td>
                          <td>{order.customer_name}</td>
                          <td>{order.items.map((item) => `${item.name} × ${Number(item.quantity)}`).join(", ")}</td>
                          <td>{money(order.total_amount)}</td>
                          <td>{order.status === "Completed" ? "Product Sold Successfully" : order.status}</td>
                          <td>{order.payment?.method || "—"} · {order.payment?.status || "Pending"}</td>
                          <td>
                            <div className="flex flex-wrap gap-2">
                              {order.status === "Pending" && (
                                <>
                                  <button type="button" disabled={updatingOrderId === order.id} onClick={() => updateOrderStatus(order.id, "Accepted")} className="font-semibold text-green-700 disabled:opacity-50">Accept</button>
                                  <button type="button" disabled={updatingOrderId === order.id} onClick={() => updateOrderStatus(order.id, "Rejected")} className="font-semibold text-red-700 disabled:opacity-50">Reject</button>
                                </>
                              )}
                              {order.status === "Accepted" && <button type="button" disabled={updatingOrderId === order.id} onClick={() => updateOrderStatus(order.id, "Preparing")} className="font-semibold text-green-700 disabled:opacity-50">Start Preparing</button>}
                              {order.status === "Preparing" && <button type="button" disabled={updatingOrderId === order.id} onClick={() => updateOrderStatus(order.id, "Ready for Pickup")} className="font-semibold text-green-700 disabled:opacity-50">Goods Ready for Pickup</button>}
                              {order.status === "Ready for Pickup" && <button type="button" disabled={updatingOrderId === order.id} onClick={() => { setCompletionOrder(order); setCashReceivedConfirmed(false); }} className="font-semibold text-green-700 disabled:opacity-50">Confirm Product Sold</button>}
                              {order.status === "Completed" && <span className="font-semibold text-green-700">Product Sold Successfully</span>}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>
          <Card id="farmer-earnings" title="My Earnings">
            <p className="text-sm text-gray-600">Confirmed payments for your fulfilled product orders.</p>
            <p className="mt-3 text-2xl font-bold text-green-800">{money(overview?.incomeReceived)}</p>
            <p className="mt-3 text-sm text-gray-600">Pending: {money(overview?.paymentsPending)}</p>
            {!overview?.recentPayments?.length && <p className="mt-2 text-sm text-gray-500">Earnings will appear when customers place orders.</p>}
          </Card>
        </div>

        <Card title="Top Customers" subtitle="Based on orders for your products">
          {overview?.topCustomers?.length ? (
            <ul>
              {overview.topCustomers.map((customer) => (
                <li key={customer.id} className="flex items-center justify-between border-b py-3 last:border-0">
                  <div><p className="text-sm font-semibold">{customer.name}</p><p className="text-xs text-gray-600">{customer.orders} orders</p></div>
                  <p className="text-sm font-bold">{money(customer.total)}</p>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-gray-500">Customer activity will appear after your products are ordered.</p>}
        </Card>

        <Card id="farmer-marketplace" title="Marketplace" subtitle="Browse approved products listed by other farmers.">
          <div className="mb-5 flex flex-wrap gap-3">
            <label className="min-w-48 flex-1">
              <span className="sr-only">Search marketplace products</span>
              <input
                type="search"
                value={marketplaceSearch}
                onChange={(event) => setMarketplaceSearch(event.target.value)}
                placeholder="Search products or farmers..."
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </label>
            <label>
              <span className="sr-only">Filter marketplace by category</span>
              <select
                value={marketplaceCategory}
                onChange={(event) => setMarketplaceCategory(event.target.value)}
                className="rounded-lg border border-gray-300 bg-white px-3 py-2"
              >
                <option value="">All categories</option>
                {marketplaceCategories.map((category) => <option key={category} value={category}>{category}</option>)}
              </select>
            </label>
          </div>
          {errors.catalog && <p role="alert" className="mb-4 text-sm text-red-700">{errors.catalog}</p>}
          {loading && <p className="py-4 text-center text-sm text-gray-500">Loading marketplace products...</p>}
          {!loading && !errors.catalog && marketplaceProducts.length === 0 && (
            <p className="py-6 text-center text-sm text-gray-500">
              {otherFarmerProducts.length === 0 ? "No products from other farmers are available." : "No other-farmer products match your search."}
            </p>
          )}
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {marketplaceProducts.map((product) => (
              <article key={product.id} className="overflow-hidden rounded-xl border border-gray-200 transition hover:-translate-y-1 hover:shadow-lg">
                {product.image ? (
                  <img src={getProductImageUrl(product.image)} alt={product.name} className="h-40 w-full object-cover" />
                ) : (
                  <div className="flex h-40 items-center justify-center bg-green-50 text-5xl" aria-hidden="true">🌱</div>
                )}
                <div className="p-4">
                  <p className="text-sm font-semibold text-green-700">{product.category}</p>
                  <h3 className="mt-1 font-bold">
                    <Link to={`/product/${product.id}`} className="hover:text-green-800 hover:underline">
                      {product.name}
                    </Link>
                  </h3>
                  <p className="my-2 text-lg font-semibold text-green-800">{money(product.price)} / {product.unit}</p>
                  <p className="mb-4 text-sm text-gray-600">{product.farmer_name} · {product.location}</p>
                  <div className="flex flex-wrap gap-2">
                    <Link to={`/product/${product.id}`} className="rounded-lg border border-green-700 px-3 py-2 text-sm font-semibold text-green-800 hover:bg-green-50">
                      View details
                    </Link>
                    <button type="button" onClick={() => addToCart(product)} className="rounded-lg bg-green-700 px-3 py-2 text-sm font-semibold text-white hover:bg-green-800">
                      Add to cart
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </Card>

        <Card id="farmer-cart" title="Your supply cart">
          <p className="mb-4 text-sm text-gray-600">Review your cart and purchase products from other farmers.</p>
          {errors.cart && <p role="alert" className="mb-3 text-sm text-red-700">{errors.cart}</p>}
          {cart.length === 0 ? (
            <p className="text-sm text-gray-500">Your supply cart is empty.</p>
          ) : (
            <>
              <ul className="divide-y divide-gray-100">
                {cart.map((item) => (
                  <li key={item.product_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <span>{item.name} — {money(item.price)} / {item.unit} × {Number(item.quantity)}</span>
                  </li>
                ))}
              </ul>
              <p className="border-t border-gray-100 pt-4 font-semibold">Total: {money(cartTotal)}</p>
              <Link to="/farmer/checkout" className="mt-4 inline-flex rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800">
                Proceed to checkout
              </Link>
            </>
          )}
        </Card>

        <Card id="farmer-notifications" title="Notifications">
          <div className="mb-3 flex justify-end">
            <button type="button" onClick={markNotificationsRead} className="text-sm font-semibold text-green-800 underline">
              Mark all read
            </button>
          </div>
          {errors.notifications && <p role="alert" className="text-red-700">{errors.notifications}</p>}
          {!errors.notifications && notifications.length === 0 ? (
            <p className="text-sm text-gray-500">No notifications yet.</p>
          ) : (
            <ul className="space-y-2">
              {notifications.map((item) => (
                <li key={item.id} className={`rounded-lg p-3 text-sm ${item.is_read ? "bg-gray-50" : "bg-green-50"}`}>
                  <p>{item.message}</p>
                  <time className="mt-1 block text-xs text-gray-500">{new Date(item.created_at).toLocaleString()}</time>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card id="farmer-profile" title="My Profile">
          <p><span className="font-semibold">Name:</span> {user?.name || "Not available"}</p>
          <p className="mt-1"><span className="font-semibold">Email:</span> {user?.email || "Not available"}</p>
          <p className="mt-1"><span className="font-semibold">Role:</span> {user?.role || "Farmer"}</p>
          <p className="mt-3 text-sm text-gray-600">Use your profile picture in the top navigation to view or request profile changes.</p>
        </Card>

      </main>
      {completionOrder && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="complete-order-title">
          <section className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 id="complete-order-title" className="text-xl font-bold text-green-950">Confirm Product Sold</h2>
            <p className="mt-2 text-sm text-gray-600">
              Order #{completionOrder.id} · {completionOrder.payment?.method || "Payment method unavailable"} · Payment {completionOrder.payment?.status || "Pending"}
            </p>
            {completionNeedsOnlinePayment ? (
              <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                Online payment has not been confirmed by the backend. The order cannot be completed until its payment status is Paid.
              </p>
            ) : completionNeedsCashConfirmation ? (
              <label className="mt-4 flex items-start gap-3 rounded-lg bg-green-50 p-3 text-sm text-green-950">
                <input
                  type="checkbox"
                  checked={cashReceivedConfirmed}
                  onChange={(event) => setCashReceivedConfirmed(event.target.checked)}
                  className="mt-1"
                />
                <span>I confirm that I received the full cash payment from the customer at pickup.</span>
              </label>
            ) : (
              <p className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-900">
                Payment is marked Paid. Confirm that the customer collected the goods to complete the order.
              </p>
            )}
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => { setCompletionOrder(null); setCashReceivedConfirmed(false); }}
                className="rounded-lg border border-gray-300 px-4 py-2 font-semibold text-gray-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  Boolean(completionNeedsOnlinePayment) ||
                  (Boolean(completionNeedsCashConfirmation) && !cashReceivedConfirmed) ||
                  updatingOrderId === completionOrder.id
                }
                onClick={() => updateOrderStatus(
                  completionOrder.id,
                  "Completed",
                  { confirmCashReceived: Boolean(completionNeedsCashConfirmation) }
                )}
                className="rounded-lg bg-green-700 px-4 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {updatingOrderId === completionOrder.id ? "Confirming..." : "Confirm Product Sold"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default FarmerDashboard;
