import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { apiRequest, getProductImageUrl } from "../api.js";

function Cart() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadCart = async () => {
    try {
      const result = await apiRequest("/api/cart");
      setItems(result.items);
      setError("");
    } catch (requestError) {
      setError(requestError.message || "Unable to load your cart.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (localStorage.getItem("token")) loadCart();
    else setLoading(false);
  }, []);

  const grouped = useMemo(() => {
    const groups = new Map();
    items.forEach((item) => {
      if (!groups.has(item.farmer_id)) {
        groups.set(item.farmer_id, {
          farmerId: item.farmer_id,
          farmerName: item.farmer_name || "Local farmer",
          location: item.location,
          items: []
        });
      }
      groups.get(item.farmer_id).items.push(item);
    });
    return [...groups.values()];
  }, [items]);

  const total = items.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);

  const updateQuantity = async (item, quantity) => {
    if (quantity < 1 || quantity > Number(item.available_quantity)) return;
    try {
      await apiRequest(`/api/cart/items/${item.product_id}`, {
        method: "PUT",
        body: { quantity }
      });
      await loadCart();
    } catch (requestError) {
      setError(requestError.message || "Unable to update quantity.");
    }
  };

  const removeItem = async (productId) => {
    try {
      await apiRequest(`/api/cart/items/${productId}`, { method: "DELETE" });
      await loadCart();
    } catch (requestError) {
      setError(requestError.message || "Unable to remove the item.");
    }
  };

  if (!localStorage.getItem("token")) {
    return (
      <main className="min-h-screen bg-green-50 p-6">
        <section className="mx-auto max-w-xl rounded-2xl bg-white p-8 text-center">
          <h1 className="text-3xl font-bold text-green-950">Shopping Cart</h1>
          <Link to="/login" className="mt-5 inline-flex rounded-lg bg-green-700 px-5 py-3 font-semibold text-white">Sign in</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-green-50 p-4 sm:p-8">
      <div className="mx-auto max-w-5xl">
        <h1 className="text-3xl font-bold text-green-950">My Shopping Cart</h1>
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-100 p-3 text-red-800">{error}</p>}
        {loading ? (
          <p className="py-10 text-center text-gray-500">Loading cart...</p>
        ) : items.length === 0 ? (
          <section className="mt-6 rounded-2xl bg-white p-8 text-center">
            <p className="text-gray-600">Your shopping cart is currently empty.</p>
            <Link to="/products" className="mt-5 inline-flex rounded-lg bg-green-700 px-5 py-3 font-semibold text-white">Continue Shopping</Link>
          </section>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_280px]">
            <div className="space-y-5">
              {grouped.map((group) => (
                <section key={group.farmerId} className="rounded-2xl bg-white p-4 shadow-sm">
                  <div className="border-b pb-3">
                    <h2 className="font-bold text-green-950">{group.farmerName}</h2>
                    <p className="text-sm text-gray-600">Pickup: {group.location}</p>
                  </div>
                  {group.items.map((item) => (
                    <article key={item.product_id} className="flex gap-3 border-b py-4 last:border-0">
                      {item.image ? (
                        <img src={getProductImageUrl(item.image)} alt={item.name} className="h-24 w-24 rounded-lg object-cover" />
                      ) : (
                        <div className="flex h-24 w-24 items-center justify-center rounded-lg bg-green-50 text-3xl">🌱</div>
                      )}
                      <div className="min-w-0 flex-1">
                        <h3 className="font-bold">{item.name}</h3>
                        <p className="mt-1 text-sm text-green-700">Rs. {Number(item.price).toLocaleString()} / {item.unit}</p>
                        <p className="mt-1 text-sm font-semibold">Subtotal: Rs. {(Number(item.price) * Number(item.quantity)).toLocaleString()}</p>
                        <div className="mt-2 flex items-center gap-3">
                          <div className="flex overflow-hidden rounded-lg border">
                            <button type="button" onClick={() => updateQuantity(item, Number(item.quantity) - 1)} className="h-9 w-9">−</button>
                            <span className="flex h-9 w-12 items-center justify-center border-x text-sm">{Number(item.quantity)} {item.unit}</span>
                            <button type="button" onClick={() => updateQuantity(item, Number(item.quantity) + 1)} className="h-9 w-9">+</button>
                          </div>
                          <button type="button" onClick={() => removeItem(item.product_id)} className="text-sm font-semibold text-red-700">Remove</button>
                        </div>
                      </div>
                    </article>
                  ))}
                </section>
              ))}
            </div>
            <aside className="h-fit rounded-2xl bg-white p-5 shadow-sm">
              <h2 className="font-bold">Order Summary</h2>
              <p className="mt-4 flex justify-between border-t pt-4 text-lg font-bold"><span>Total</span><span>Rs. {total.toLocaleString()}</span></p>
              <Link to="/customer/checkout" className="mt-5 block rounded-lg bg-green-700 py-3 text-center font-semibold text-white">Checkout</Link>
              <Link to="/products" className="mt-3 block text-center text-sm font-semibold text-green-800">Continue Shopping</Link>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}

export default Cart;
