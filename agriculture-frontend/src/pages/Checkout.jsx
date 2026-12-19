import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { apiRequest, getProductImageUrl, getStoredUser } from "../api.js";

function Checkout() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = getStoredUser();
  const role = String(user?.role || "").toLowerCase();
  const buyNow = location.state?.buyNow;
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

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
    else setLoading(false);
    return () => { active = false; };
  }, [buyNow?.productId, buyNow?.quantity]);

  const total = useMemo(
    () => cart.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0),
    [cart]
  );

  const placeOrder = async () => {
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
      setSubmitting(false);
    }
  };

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
        <Link to={role === "farmer" ? "/farmer#farmer-cart" : "/customer#cart"} className="font-semibold text-green-800">← Back to cart</Link>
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
              <button type="button" onClick={placeOrder} disabled={submitting} className="mt-5 w-full rounded-lg bg-green-700 py-3 font-semibold text-white disabled:opacity-60">
                {submitting ? "Placing order..." : "Place Order"}
              </button>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}

export default Checkout;
