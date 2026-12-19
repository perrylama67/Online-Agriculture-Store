import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { apiRequest, getStoredUser } from "../api.js";

const paymentMethods = ["Cash on Delivery", "eSewa", "Khalti", "Bank Transfer"];

function Checkout() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = getStoredUser();
  const role = String(user?.role || "").toLowerCase();
  const buyNowProductId = Number(location.state?.buyNow?.productId);
  const buyNowQuantity = Number(location.state?.buyNow?.quantity);
  const hasBuyNow = Number.isSafeInteger(buyNowProductId) &&
    buyNowProductId > 0 &&
    Number.isFinite(buyNowQuantity) &&
    buyNowQuantity > 0;
  const [cart, setCart] = useState([]);
  const [shippingAddress, setShippingAddress] = useState(user?.address || "");
  const [paymentMethod, setPaymentMethod] = useState(paymentMethods[0]);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem("token")));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!localStorage.getItem("token")) return undefined;
    let active = true;
    const loadCheckoutItems = async () => {
      try {
        if (hasBuyNow) {
          const { product } = await apiRequest(`/api/products/${buyNowProductId}`);
          if (buyNowQuantity > Number(product.quantity)) {
            throw new Error("Requested quantity exceeds available stock.");
          }
          if (active) {
            setCart([{
              product_id: product.id,
              name: product.name,
              price: product.price,
              unit: product.unit,
              quantity: buyNowQuantity
            }]);
          }
        } else {
          const { items } = await apiRequest("/api/cart");
          if (active) setCart(items);
        }
      } catch (requestError) {
        if (active) setError(requestError.message || "Unable to load checkout items.");
      } finally {
        if (active) setLoading(false);
      }
    };
    loadCheckoutItems();
    return () => {
      active = false;
    };
  }, [buyNowProductId, buyNowQuantity, hasBuyNow]);

  useEffect(() => {
    const refreshAddress = () => {
      setShippingAddress(getStoredUser()?.address || "");
    };
    window.addEventListener("profile-change", refreshAddress);
    window.addEventListener("auth-change", refreshAddress);
    return () => {
      window.removeEventListener("profile-change", refreshAddress);
      window.removeEventListener("auth-change", refreshAddress);
    };
  }, []);

  const total = cart.reduce(
    (sum, item) => sum + Number(item.price) * Number(item.quantity),
    0
  );

  const placeOrder = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const body = {
        shipping_address: shippingAddress,
        payment_method: paymentMethod
      };
      if (hasBuyNow) {
        body.buy_now = true;
        body.product_id = buyNowProductId;
        body.quantity = buyNowQuantity;
      }
      const result = await apiRequest("/api/orders", {
        method: "POST",
        body
      });
      navigate(role === "farmer" ? "/farmer#farmer-orders" : "/customer#orders", {
        replace: true,
        state: { notice: `${result.message} Order #${result.orderId}.` }
      });
    } catch (requestError) {
      setError(requestError.message || "Unable to place your order.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!localStorage.getItem("token")) {
    return (
      <main className="min-h-screen bg-green-50 p-6 sm:p-10">
        <section className="mx-auto max-w-xl rounded-2xl bg-white p-8 text-center shadow">
          <h1 className="text-3xl font-bold text-green-900">Sign in to checkout</h1>
          <p className="mt-3 text-gray-600">Your cart and order history are available after you sign in.</p>
          <Link to="/login" className="mt-6 inline-flex rounded-lg bg-green-700 px-5 py-3 font-semibold text-white hover:bg-green-800">
            Login
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-green-50 p-4 sm:p-8">
      <div className="mx-auto max-w-3xl">
        <Link
          to={role === "farmer" ? "/farmer#farmer-cart" : "/customer#cart"}
          className="font-semibold text-green-800 hover:underline"
        >
          ← Back to cart
        </Link>
        <h1 className="mt-4 text-3xl font-bold text-green-950">Checkout</h1>
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-100 p-3 text-red-800">{error}</p>}
        {loading && <p className="py-8 text-center text-gray-500">Loading your cart...</p>}
        {!loading && cart.length === 0 && (
          <section className="mt-6 rounded-xl bg-white p-6 shadow-sm">
            <p className="text-gray-600">Your cart is empty.</p>
          </section>
        )}
        {!loading && cart.length > 0 && (
          <form onSubmit={placeOrder} className="mt-6 space-y-5 rounded-2xl bg-white p-5 shadow-sm sm:p-8">
            <section>
              <h2 className="text-xl font-bold">Order summary</h2>
              <ul className="mt-3 divide-y divide-gray-100">
                {cart.map((item) => (
                  <li key={item.product_id} className="flex justify-between gap-4 py-3">
                    <span>{item.name} × {Number(item.quantity)} {item.unit}</span>
                    <span>Rs. {(Number(item.price) * Number(item.quantity)).toLocaleString()}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 border-t border-gray-100 pt-4 text-right text-lg font-bold">
                Total: Rs. {total.toLocaleString()}
              </p>
            </section>

            <label className="block font-semibold text-gray-700">
              Shipping address
              <textarea
                required
                minLength="5"
                maxLength="5000"
                value={shippingAddress}
                onChange={(event) => setShippingAddress(event.target.value)}
                rows="3"
                className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2 font-normal"
              />
            </label>

            <label className="block font-semibold text-gray-700">
              Payment method
              <select
                value={paymentMethod}
                onChange={(event) => setPaymentMethod(event.target.value)}
                className="mt-2 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 font-normal"
              >
                {paymentMethods.map((method) => <option key={method}>{method}</option>)}
              </select>
            </label>
            <p className="text-sm text-gray-500">
              Orders and payment records are saved immediately. Online payment processing is not configured; payments remain pending until confirmed.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-green-700 px-5 py-3 font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Placing order..." : "Place order"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

export default Checkout;
