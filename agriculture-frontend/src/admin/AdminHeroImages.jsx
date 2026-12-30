import { useEffect, useRef, useState } from "react";
import { API_BASE_URL, apiRequest } from "../api.js";
import aboutHero from "../assets/AboutHero.jpg";
import contactHero from "../assets/ContactHero.png";
import customerHero from "../assets/customer-hero-banner.png";
import homeHero from "../assets/HomeHero.png";
import productHero from "../assets/productHero.jpg";
import farmerHero from "../assets/Farmerhero.jpg";

const heroOptions = [
  { id: "home", label: "Public homepage", image: homeHero },
  { id: "products", label: "Products page", image: productHero },
  { id: "about", label: "About page", image: aboutHero },
  { id: "contact", label: "Contact page", image: contactHero },
  { id: "customer-dashboard", label: "Customer dashboard", image: customerHero },
  { id: "farmers", label: "Local farmers banner", image: farmerHero }
];

const acceptedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maximumFileSize = 5 * 1024 * 1024;

function imageUrl(url) {
  return url
    ? `${API_BASE_URL}${url.startsWith("/") ? "" : "/"}${url}`
    : "";
}

function AdminHeroImages() {
  const [heroUrls, setHeroUrls] = useState({});
  const [files, setFiles] = useState({});
  const [previews, setPreviews] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingHero, setSavingHero] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const inputRefs = useRef({});
  const previewUrls = useRef({});

  useEffect(() => () => {
    Object.values(previewUrls.current).forEach((url) => URL.revokeObjectURL(url));
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest("/api/settings/heroes")
      .then(({ heroes }) => {
        if (active) {
          setHeroUrls(heroes || {});
        }
      })
      .catch((requestError) => {
        console.error("Admin hero image lookup failed:", requestError);
        if (active) {
          setError(requestError.message || "Unable to load hero images.");
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleFileChange = (heroId, event) => {
    const file = event.target.files?.[0] || null;
    setError("");
    setNotice("");

    const clearPreview = () => {
      if (previewUrls.current[heroId]) {
        URL.revokeObjectURL(previewUrls.current[heroId]);
        delete previewUrls.current[heroId];
      }
      setPreviews((current) => ({ ...current, [heroId]: "" }));
    };

    if (!file) {
      clearPreview();
      setFiles((current) => ({ ...current, [heroId]: null }));
      return;
    }
    if (!acceptedTypes.has(file.type)) {
      clearPreview();
      setFiles((current) => ({ ...current, [heroId]: null }));
      event.target.value = "";
      setError("Choose a JPG, PNG, or WEBP image.");
      return;
    }
    if (file.size > maximumFileSize) {
      clearPreview();
      setFiles((current) => ({ ...current, [heroId]: null }));
      event.target.value = "";
      setError("Hero image must be 5 MB or smaller.");
      return;
    }

    if (previewUrls.current[heroId]) {
      URL.revokeObjectURL(previewUrls.current[heroId]);
    }
    const previewUrl = URL.createObjectURL(file);
    previewUrls.current[heroId] = previewUrl;
    setPreviews((current) => ({ ...current, [heroId]: previewUrl }));
    setFiles((current) => ({ ...current, [heroId]: file }));
  };

  const updateHero = async (hero) => {
    const file = files[hero.id];
    if (!file) {
      setError(`Choose an image for the ${hero.label} first.`);
      return;
    }

    setSavingHero(hero.id);
    setError("");
    setNotice("");
    const formData = new FormData();
    formData.append("image", file);

    try {
      const result = await apiRequest(`/api/settings/heroes/${hero.id}`, {
        method: "PUT",
        body: formData
      });
      setHeroUrls((current) => ({ ...current, [hero.id]: result.heroUrl }));
      setFiles((current) => ({ ...current, [hero.id]: null }));
      if (previewUrls.current[hero.id]) {
        URL.revokeObjectURL(previewUrls.current[hero.id]);
        delete previewUrls.current[hero.id];
      }
      setPreviews((current) => ({ ...current, [hero.id]: "" }));
      if (inputRefs.current[hero.id]) {
        inputRefs.current[hero.id].value = "";
      }
      window.dispatchEvent(new CustomEvent("site-hero-updated", {
        detail: { heroId: hero.id, heroUrl: result.heroUrl }
      }));
      setNotice(`${hero.label} hero image updated.`);
    } catch (requestError) {
      setError(requestError.message || `Unable to update the ${hero.label} hero image.`);
    } finally {
      setSavingHero("");
    }
  };

  return (
    <main className="min-w-0 p-4 sm:p-8">
      <h1 className="text-2xl font-bold text-green-950 sm:text-3xl">Manage Hero Images</h1>
      <p className="mt-2 text-gray-600">
        Upload background images for the public pages and customer dashboard. JPG, PNG, or WEBP; maximum 5 MB each.
      </p>

      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
      {notice && <p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-green-800">{notice}</p>}

      <div className="mt-6 grid gap-5 xl:grid-cols-2">
        {heroOptions.map((hero) => {
          const selectedFile = files[hero.id];
          const preview = selectedFile
            ? previews[hero.id]
            : imageUrl(heroUrls[hero.id]) || hero.image;

          return (
            <section key={hero.id} className="rounded-xl bg-white p-5 shadow-sm">
              <h2 className="text-lg font-semibold text-gray-900">{hero.label}</h2>
              <div className="mt-3 h-40 overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
                {loading ? (
                  <p className="flex h-full items-center justify-center text-sm text-gray-500">Loading hero image...</p>
                ) : (
                  <img src={preview} alt={`${hero.label} hero preview`} className="h-full w-full object-cover" />
                )}
              </div>
              <label className="mt-4 block text-sm font-semibold text-gray-800">
                Choose replacement image
                <input
                  ref={(element) => { inputRefs.current[hero.id] = element; }}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(event) => handleFileChange(hero.id, event)}
                  className="mt-2 block w-full rounded-lg border border-gray-300 p-2 text-sm font-normal"
                />
              </label>
              <button
                type="button"
                onClick={() => updateHero(hero)}
                disabled={loading || savingHero === hero.id || !selectedFile}
                className="mt-4 rounded-lg bg-green-700 px-5 py-2.5 font-semibold text-white transition hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {savingHero === hero.id ? "Saving..." : "Update image"}
              </button>
            </section>
          );
        })}
      </div>
    </main>
  );
}

export default AdminHeroImages;
