
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { apiRequest, getProductImageUrl } from "../api.js";

function productFormValues(product) {
  return {
    name: product.name || "",
    category: product.category || "",
    price: product.price ?? "",
    quantity: product.quantity ?? "",
    unit: product.unit || "Kg",
    description: product.description || "",
    brand: product.brand || "",
    stockStatus: product.stockStatus || "Available",
    location: product.location || "",
    image: null,
  };
}

export default function AddProduct() {
  const [product, setProduct] = useState({
    name: "",
    category: "",
    price: "",
    quantity: "",
    unit: "Kg",
    description: "",
    brand: "",
    stockStatus: "Available",
    location: "",
    image: null,
  });
  const navigate = useNavigate();
  const location = useLocation();
  const editId = new URLSearchParams(location.search).get("edit");
  const [preview, setPreview] = useState(null);
  const [existingImage, setExistingImage] = useState(null);
  const [originalProduct, setOriginalProduct] = useState(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(Boolean(editId));
  const [submitting, setSubmitting] = useState(false);
  const imageInputRef = useRef(null);

  useEffect(() => {
    if (!editId) return undefined;
    let active = true;
    apiRequest(`/api/farmer/products/${encodeURIComponent(editId)}`)
      .then(({ product: existingProduct }) => {
        if (!active) return;
        setProduct(productFormValues(existingProduct));
        setOriginalProduct(existingProduct);
        setExistingImage(existingProduct.image);
        setPreview(existingProduct.image ? getProductImageUrl(existingProduct.image) : null);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || "Unable to load this product.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [editId]);

  useEffect(() => {
    if (preview?.startsWith("blob:")) {
      return () => URL.revokeObjectURL(preview);
    }
    return undefined;
  }, [preview]);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setProduct((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleImage = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG, or WEBP product image.");
      e.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Product image must be 5 MB or smaller.");
      e.target.value = "";
      return;
    }
    setError("");
    setRemoveImage(false);
    setProduct((prev) => ({ ...prev, image: file }));
    setPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!editId && !product.image) {
      setError("Please upload a product image.");
      return;
    }

    const body = new FormData();
    Object.entries(product).forEach(([key, value]) => {
      if (key !== "image") body.append(key, String(value ?? ""));
    });
    body.append("removeImage", String(removeImage));
    if (product.image) body.append("image", product.image);

    setSubmitting(true);
    try {
      await apiRequest(
        editId ? `/api/farmer/products/${encodeURIComponent(editId)}` : "/api/farmer/products",
        { method: editId ? "PUT" : "POST", body }
      );
      navigate("/farmer#farmer-products");
    } catch (requestError) {
      setError(requestError.message || "Unable to save product.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">

      {/* PAGE HEADER */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-800">
          {editId ? "Edit Product" : "Add New Product"}
        </h1>

        <p className="mt-2 text-gray-500">
          {editId
            ? "Update your listing. The changes will be reviewed before publication."
            : "Add your agricultural products to the marketplace for administrator review."}
        </p>
      </div>

      {loading ? (
        <p className="rounded-xl bg-white p-6 text-center text-gray-600">Loading product...</p>
      ) : (
      <form onSubmit={handleSubmit} className="space-y-6">
        {error && <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-700">{error}</p>}

        {/* BASIC INFORMATION */}
        <div className="rounded-xl bg-white p-6 shadow-sm">
          <h2 className="mb-6 text-xl font-semibold text-gray-800">
            Basic Information
          </h2>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">

            <div>
              <label className="mb-2 block font-medium text-gray-700">
                Product Name *
              </label>

              <input
                type="text"
                name="name"
                value={product.name}
                onChange={handleChange}
                placeholder="e.g. Apple , Cabbage"
                required
                className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-green-600"
              />
            </div>

            <div>
              <label className="mb-2 block font-medium text-gray-700">
                Category *
              </label>

              <select
                name="category"
                value={product.category}
                onChange={handleChange}
                required
                className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-green-600"
              >
                <option value="">Select Category</option>
                <option value="Fruits">Fruits</option>
                <option value="Vegetables">Vegetables</option>
                <option value="Grains">Grains</option>
                <option value="Plants & Saplings">Plants & Saplings</option>
                <option value="Animal Feed">Animal Feed</option>
                <option value="Seeds">Seeds</option>
                <option value="Fertilizers">Fertilizers</option>
                <option value="Agricultural Tools">Agricultural Tools</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="mb-2 block font-medium text-gray-700">
                Brand Name
              </label>

              <input
                type="text"
                name="brand"
                value={product.brand}
                onChange={handleChange}
                placeholder="Enter brand name"
                className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-green-600"
              />
            </div>

            <div>
              <label className="mb-2 block font-medium text-gray-700">
                Product Location *
              </label>

              <input
                type="text"
                name="location"
                value={product.location}
                onChange={handleChange}
                placeholder="e.g. Dhading, Nepal"
                required
                className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-green-600"
              />
            </div>

          </div>
        </div>

        {/* PRODUCT IMAGE */}
        <div className="rounded-xl bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-xl font-semibold text-gray-800">
            Product Image *
          </h2>

          <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-300 p-6">

            {preview ? (
              <img
                src={preview}
                alt="Product Preview"
                className="mb-4 h-52 w-52 rounded-lg object-cover"
              />
            ) : (
              <div className="mb-4 text-center">
                <div className="text-5xl text-green-600">📷</div>
                <p className="mt-3 font-medium text-gray-700">
                  Upload Product Image
                </p>
                <p className="text-sm text-gray-400">
                  PNG, JPG or WEBP, up to 5 MB
                </p>
              </div>
            )}

            <label className="cursor-pointer rounded-lg bg-green-600 px-6 py-3 font-medium text-white hover:bg-green-700">
              {product.image ? "Change Image" : preview ? "Keep Current Image" : "Choose Image"}

              <input
                ref={imageInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleImage}
                className="hidden"
              />
            </label>

            {(preview || removeImage) && (
              <button
                type="button"
                onClick={() => {
                  if (existingImage && !product.image && !removeImage) {
                    setRemoveImage(true);
                    setPreview(null);
                    return;
                  }
                  setRemoveImage(false);
                  setProduct((previous) => ({ ...previous, image: null }));
                  setPreview(existingImage ? getProductImageUrl(existingImage) : null);
                  if (imageInputRef.current) imageInputRef.current.value = "";
                }}
                className="mt-3 text-sm font-semibold text-red-700 underline"
              >
                {removeImage ? "Keep current image" : existingImage && !product.image ? "Remove image" : "Remove selected image"}
              </button>
            )}

          </div>
        </div>

        {/* PRICE AND STOCK */}
        <div className="rounded-xl bg-white p-6 shadow-sm">
          <h2 className="mb-6 text-xl font-semibold text-gray-800">
            Pricing & Inventory
          </h2>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">

            <div>
              <label className="mb-2 block font-medium text-gray-700">
                Price (NPR) *
              </label>

              <input
                type="number"
                name="price"
                value={product.price}
                onChange={handleChange}
                placeholder="Enter price"
                min="0.01"
                step="0.01"
                required
                className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-green-600"
              />
            </div>

            <div>
              <label className="mb-2 block font-medium text-gray-700">
                Available Quantity *
              </label>

              <input
                type="number"
                name="quantity"
                value={product.quantity}
                onChange={handleChange}
                placeholder="Enter quantity"
                min="0"
                step="any"
                required
                className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-green-600"
              />
            </div>

            <div>
              <label className="mb-2 block font-medium text-gray-700">
                Unit *
              </label>

              <select
                name="unit"
                value={product.unit}
                onChange={handleChange}
                className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-green-600"
              >
                <option value="Kg">Kilogram (Kg)</option>
                <option value="Quintal">Quintal</option>
                <option value="Ton">Ton</option>
                <option value="Bag">Bag</option>
                <option value="Piece">Piece</option>
                <option value="Liter">Liter</option>
                <option value="Packet">Packet</option>
              </select>
            </div>

            <div>
              <label className="mb-2 block font-medium text-gray-700">
                Stock Status
              </label>

              <select
                name="stockStatus"
                value={product.stockStatus}
                onChange={handleChange}
                className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-green-600"
              >
                <option value="Available">Available</option>
                <option value="Limited Stock">Limited Stock</option>
                <option value="Out of Stock">Out of Stock</option>
              </select>
            </div>

          </div>
        </div>

        {/* DESCRIPTION */}
        <div className="rounded-xl bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-xl font-semibold text-gray-800">
            Product Description
          </h2>

          <textarea
            name="description"
            value={product.description}
            onChange={handleChange}
            rows="5"
            placeholder="Describe your product, quality, ingredients, benefits, and other details..."
            className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-green-600"
          />
        </div>

        {/* BUTTONS */}
        <div className="flex flex-wrap justify-end gap-4">

          <button
            type="button"
            onClick={() => {
              if (originalProduct) {
                setProduct(productFormValues(originalProduct));
                setPreview(originalProduct.image ? getProductImageUrl(originalProduct.image) : null);
              } else {
                setProduct({
                  name: "",
                  category: "",
                  price: "",
                  quantity: "",
                  unit: "Kg",
                  description: "",
                  brand: "",
                  stockStatus: "Available",
                  location: "",
                  image: null,
                });
                setPreview(null);
              }
              setRemoveImage(false);
              if (imageInputRef.current) imageInputRef.current.value = "";
              setError("");
            }}
            className="rounded-lg border border-gray-300 px-6 py-3 font-medium text-gray-700 hover:bg-gray-100"
          >
            Reset
          </button>

          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-green-600 px-8 py-3 font-semibold text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Saving..." : editId ? "Save Changes" : "+ Add Product"}
          </button>

          <button type="button" onClick={() => navigate("/farmer#farmer-products")}
              className="bg-green-700 text-white px-4 py-2 rounded-lg hover:bg-green-800" >
                      Back
          </button>

        </div>

      </form>
      )}
    </div>
  );
}
