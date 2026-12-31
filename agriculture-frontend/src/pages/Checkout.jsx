import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { apiRequest, getProductImageUrl, getStoredUser } from "../api.js";
import { FiX } from "react-icons/fi";

function Checkout() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = getStoredUser();
  const role = String(user?.role || "").toLowerCase();
  const buyNow = location.state?.buyNow;
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem("token")));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmationOpen, setConfirmationOpen] = useState(false);
  const submittingRef = useRef(false);
  const placeOrderButtonRef = useRef(null);
  const closeButtonRef = useRef(null);
  const cancelButtonRef = useRef(null);
  const confirmButtonRef = useRef(null);
  const confirmationDialogRef = useRef(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        if (buyNow?.productId) {
          const { product } = await apiRequest(`/api/products/${buyNow.productId}`);
          if (!active) return;
          setCart([{
            product_id: product.id,
            name: product.name,
            price: product.price,
            unit: product.unit,
            quantity: buyNow.quantity,
            image: product.image,
            farmer_id: product.farmer_id,
            farmer_name: product.farmer_name,
            location: product.location,
            farmer_phone: product.farmer_phone,
            farmer_province: product.farmer_province,
            farmer_district: product.farmer_district,
            farmer_municipality: product.farmer_municipality,
            farmer_ward: product.farmer_ward,
            farmer_address_line: product.farmer_address_line
          }]);
        } else {
          const result = await apiRequest("/api/cart");
          if (active) setCart(result.items);
        }
      } catch (requestError) {
        if (active) setError(requestError.message || "Unable to load checkout items.");
      } finally {
        if (active) setLoading(false);
      }
    };
    if (localStorage.getItem("token")) load();
    return () => { active = false; };
  }, [buyNow?.productId, buyNow?.quantity]);

  const total = useMemo(
    () => cart.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0),
    [cart]
  );

  const placeOrder = async (lockAlreadyHeld = false) => {
    if (!lockAlreadyHeld) {
      if (submittingRef.current) return;
      submittingRef.current = true;
    }
    setSubmitting(true);
    setError("");
    try {
      const body = { payment_method: "Cash at Pickup" };
      if (buyNow?.productId) {
        body.buy_now = true;
        body.product_id = buyNow.productId;
        body.quantity = buyNow.quantity;
      }
      const result = await apiRequest("/api/orders", { method: "POST", body });
      navigate(role === "farmer" ? "/farmer#farmer-orders" : "/customer#orders", {
        replace: true,
        state: { notice: `${result.message} Order #${result.orderId}.`, confirmation: result }
      });
    } catch (requestError) {
      setError(requestError.message || "Unable to place your order.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const closeConfirmation = useCallback(() => {
    if (submittingRef.current) return;
    setConfirmationOpen(false);
    requestAnimationFrame(() => placeOrderButtonRef.current?.focus());
  }, []);

  const confirmPlaceOrder = () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setConfirmationOpen(false);
    requestAnimationFrame(() => void placeOrder(true));
  };

  useEffect(() => {
    if (!confirmationOpen) return undefined;
    cancelButtonRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeConfirmation();
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = [
        closeButtonRef.current,
        cancelButtonRef.current,
        confirmButtonRef.current
      ].filter(Boolean);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!confirmationDialogRef.current?.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [confirmationOpen, closeConfirmation]);

  if (!localStorage.getItem("token")) {
    return (
      <main className="min-h-screen bg-green-50 p-6">
        <section className="mx-auto max-w-xl rounded-2xl bg-white p-8 text-center">
          <h1 className="text-3xl font-bold">Sign in to checkout</h1>
          <Link to="/login" className="mt-5 inline-flex rounded-lg bg-green-700 px-5 py-3 font-semibold text-white">Login</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-green-50 p-4 sm:p-8">
      <div className="mx-auto max-w-5xl">
        <Link
  to={role === "farmer" ? "/farmer#farmer-cart" : "/customer#cart"}
  className="inline-block rounded-lg bg-green-800 px-5 py-2 font-semibold text-white hover:bg-green-900"
>
  Back
</Link>
        <h1 className="mt-4 text-3xl font-bold text-green-950">Checkout</h1>
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-100 p-3 text-red-800">{error}</p>}
        {loading ? (
          <p className="py-10 text-center text-gray-500">Loading checkout...</p>
        ) : cart.length === 0 ? (
          <section className="mt-6 rounded-2xl bg-white p-6 text-center"><p>Your cart is empty.</p></section>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
            <div className="space-y-5">
              <section className="rounded-2xl bg-white p-5 shadow-sm">
                <h2 className="font-bold">Customer Information</h2>
                <dl className="mt-3 text-sm text-gray-700">
                  <div className="flex gap-2"><dt className="font-semibold">Name:</dt><dd>{user?.name}</dd></div>
                  <div className="mt-1 flex gap-2"><dt className="font-semibold">Contact:</dt><dd>{user?.phone}</dd></div>
                </dl>
              </section>
              {cart.map((item) => (
                <section key={item.product_id} className="rounded-2xl bg-white p-5 shadow-sm">
                  <div className="flex gap-4">
                    {item.image ? <img src={getProductImageUrl(item.image)} alt={item.name} className="h-24 w-24 rounded-lg object-cover" /> : <div className="flex h-24 w-24 items-center justify-center rounded-lg bg-green-50 text-3xl">🌱</div>}
                    <div className="min-w-0 flex-1">
                      <h2 className="font-bold">{item.name}</h2>
                      <p className="text-sm text-gray-600">{item.farmer_name}</p>
                      <p className="mt-2 text-sm">Quantity: {Number(item.quantity)} {item.unit}</p>
                      <p className="text-sm">Rs. {Number(item.price).toLocaleString()} / {item.unit}</p>
                      <p className="mt-2 font-bold text-green-800">Subtotal: Rs. {(Number(item.price) * Number(item.quantity)).toLocaleString()}</p>
                    </div>
                  </div>
                  <div className="mt-4 rounded-lg bg-green-50 p-3 text-sm">
                    <p className="font-semibold">Farmer pickup information</p>
                    <p>{item.farmer_name} · {item.farmer_phone || "Contact number not provided"}</p>
                    <p>{[item.location, item.farmer_municipality, item.farmer_district, item.farmer_province].filter(Boolean).join(", ")}</p>
                    {item.farmer_phone && <a className="mt-2 inline-block font-semibold text-green-800" href={`tel:${item.farmer_phone}`}>Contact Farmer</a>}
                  </div>
                </section>
              ))}
            </div>
            <aside className="h-fit rounded-2xl bg-white p-5 shadow-sm">
              <h2 className="font-bold">Order Summary</h2>
              <div className="mt-4 space-y-2 text-sm">
                <p className="flex justify-between"><span>Product subtotal</span><span>Rs. {total.toLocaleString()}</span></p>
                <p className="flex justify-between border-t pt-3 text-lg font-bold"><span>Total payable</span><span>Rs. {total.toLocaleString()}</span></p>
              </div>
              <div className="mt-5 rounded-lg border border-green-700 bg-green-50 p-3">
                <h3 className="font-bold text-gray-900">Payment method: Cash at Pickup</h3>
                <p className="mt-1 text-sm text-gray-600">
                  Pay the farmer directly when collecting your goods.
                </p>
              </div>
              <button
                ref={placeOrderButtonRef}
                type="button"
                onClick={() => {
                  setError("");
                  setConfirmationOpen(true);
                }}
                disabled={submitting}
                className="mt-5 w-full rounded-lg bg-green-700 py-3 font-semibold text-white transition hover:bg-green-800 disabled:opacity-60"
              >
                {submitting ? "Placing order..." : "Place Order"}
              </button>
            </aside>
          </div>
        )}
      </div>
      {confirmationOpen && (
        <div
          className="checkout-confirmation-backdrop fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeConfirmation();
          }}
        >
          <section
            ref={confirmationDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-order-title"
            aria-describedby="confirm-order-message"
            className="checkout-confirmation-panel w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <h2 id="confirm-order-title" className="text-xl font-bold text-green-950">
                Confirm Your Order
              </h2>
              <button
                ref={closeButtonRef}
                type="button"
                aria-label="Close confirmation"
                onClick={closeConfirmation}
                className="rounded-lg p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-700"
              >
                <FiX aria-hidden="true" className="h-5 w-5" />
              </button>
            </div>
            <p id="confirm-order-message" className="mt-3 text-gray-700">
              Are you sure you want to place this order?
            </p>
            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                ref={cancelButtonRef}
                type="button"
                onClick={closeConfirmation}
                className="rounded-lg border border-gray-300 px-4 py-2.5 font-semibold text-gray-700 transition hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-700"
              >
                No, Go Back
              </button>
              <button
                ref={confirmButtonRef}
                type="button"
                onClick={confirmPlaceOrder}
                disabled={submitting}
                className="rounded-lg bg-green-700 px-4 py-2.5 font-semibold text-white transition hover:bg-green-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-700 focus-visible:ring-offset-2"
              >
                Yes, Place Order
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

export default Checkout;
