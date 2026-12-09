import { useCallback, useEffect, useState } from "react";
import { API_BASE_URL } from "../api.js";

const nextOrderStatuses = {
  Pending: ["Confirmed", "Cancelled"],
  Confirmed: ["Processing", "Cancelled"],
  Processing: ["Shipped", "Cancelled"],
  Shipped: ["Delivered"],
  Delivered: [],
  Cancelled: []
};

const nextPaymentStatuses = {
  Pending: ["Paid", "Failed"],
  Paid: ["Refunded"],
  Failed: ["Pending", "Paid"],
  Refunded: []
};

function ManageOrders() {
  const [orders, setOrders] = useState([]);
  const [statusChoices, setStatusChoices] = useState({});
  const [paymentChoices, setPaymentChoices] = useState({});
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadOrders = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/orders`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "Unable to load orders.");
      setOrders(data.orders);
      setStatusChoices(Object.fromEntries(data.orders.map((order) => [order.id, order.status])));
      setPaymentChoices(Object.fromEntries(
        data.orders.filter((order) => order.payment).map((order) => [order.payment.id, order.payment.status])
      ));
    } catch (requestError) {
      setError(requestError.message || "Unable to load orders.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const updateOrder = async (order) => {
    const status = statusChoices[order.id];
    if (!status || status === order.status) return;
    setUpdating(`order-${order.id}`);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/orders/${order.id}/status`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ status })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "Unable to update order.");
      setNotice(data.message);
      setLoading(true);
      await loadOrders();
    } catch (requestError) {
      setError(requestError.message || "Unable to update order.");
    } finally {
      setUpdating("");
    }
  };

  const updatePayment = async (payment) => {
    const status = paymentChoices[payment.id];
    if (!status || status === payment.status) return;
    setUpdating(`payment-${payment.id}`);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/payments/${payment.id}/status`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ status })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "Unable to update payment.");
      setNotice(data.message);
      setLoading(true);
      await loadOrders();
    } catch (requestError) {
      setError(requestError.message || "Unable to update payment.");
    } finally {
      setUpdating("");
    }
  };

  return (
    <div className="min-w-0 p-4 sm:p-8">
      <h1 className="text-2xl font-bold text-green-950 sm:text-3xl">Manage Orders</h1>
      <p className="mt-2 text-gray-600">View customer orders and update delivery and payment status.</p>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
      {notice && <p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-green-800">{notice}</p>}
      {loading && <p className="py-8 text-center text-gray-500">Loading orders...</p>}
      {!loading && orders.length === 0 && !error && (
        <p className="mt-6 rounded-xl bg-white p-8 text-center text-gray-500">No orders have been placed yet.</p>
      )}

      {!loading && orders.length > 0 && (
        <div className="mt-6 space-y-4">
          {orders.map((order) => (
            <article key={order.id} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
              <header className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-green-950">Order #{order.id}</h2>
                  <p className="text-sm text-gray-600">{order.customer_name} · {new Date(order.created_at).toLocaleString()}</p>
                  <p className="mt-1 text-sm text-gray-600">Ship to: {order.shipping_address}</p>
                </div>
                <p className="text-lg font-bold">Rs. {Number(order.total_amount).toLocaleString()}</p>
              </header>

              <ul className="divide-y divide-gray-100">
                {order.items.map((item) => (
                  <li key={`${order.id}-${item.product_id}`} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                    <span>{item.name} · Farmer #{item.farmer_id}</span>
                    <span>{Number(item.quantity)} {item.unit} × Rs. {Number(item.price).toLocaleString()}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 grid gap-4 border-t border-gray-100 pt-4 md:grid-cols-2">
                <div className="flex flex-wrap items-end gap-2">
                  <label className="flex-1 text-sm font-semibold text-gray-700">
                    Order status
                    <select
                      value={statusChoices[order.id] || order.status}
                      disabled={nextOrderStatuses[order.status].length === 0}
                      onChange={(event) => setStatusChoices((previous) => ({ ...previous, [order.id]: event.target.value }))}
                      className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2"
                    >
                      <option value={order.status}>{order.status}</option>
                      {nextOrderStatuses[order.status].map((status) => <option key={status}>{status}</option>)}
                    </select>
                  </label>
                  <button
                    type="button"
                    disabled={updating === `order-${order.id}` || statusChoices[order.id] === order.status}
                    onClick={() => updateOrder(order)}
                    className="rounded-lg bg-green-700 px-4 py-2 font-semibold text-white hover:bg-green-800 disabled:opacity-50"
                  >
                    Update
                  </button>
                </div>

                {order.payment && (
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="flex-1 text-sm">
                      <p className="font-semibold text-gray-700">{order.payment.method} · Rs. {Number(order.payment.amount).toLocaleString()}</p>
                      <label className="mt-1 block font-semibold text-gray-700">
                        Payment status
                        <select
                          value={paymentChoices[order.payment.id] || order.payment.status}
                          disabled={nextPaymentStatuses[order.payment.status].length === 0}
                          onChange={(event) => setPaymentChoices((previous) => ({ ...previous, [order.payment.id]: event.target.value }))}
                          className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 font-normal"
                        >
                          <option value={order.payment.status}>{order.payment.status}</option>
                          {nextPaymentStatuses[order.payment.status].map((status) => (
                            <option key={status}>{status}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <button
                      type="button"
                      disabled={updating === `payment-${order.payment.id}` || paymentChoices[order.payment.id] === order.payment.status}
                      onClick={() => updatePayment(order.payment)}
                      className="rounded-lg border border-green-700 px-4 py-2 font-semibold text-green-800 hover:bg-green-50 disabled:opacity-50"
                    >
                      Update payment
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default ManageOrders;
