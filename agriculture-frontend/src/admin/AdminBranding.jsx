import { useEffect, useRef, useState } from "react";
import { API_BASE_URL, apiRequest } from "../api.js";
import agricultureLogo from "../assets/agriculture-logo.png";

const acceptedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maximumFileSize = 5 * 1024 * 1024;

function logoSource(logoUrl) {
  return logoUrl
    ? `${API_BASE_URL}${logoUrl.startsWith("/") ? "" : "/"}${logoUrl}`
    : agricultureLogo;
}

function AdminBranding() {
  const [currentLogo, setCurrentLogo] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedPreview, setSelectedPreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const fileInput = useRef(null);

  useEffect(() => () => {
    if (selectedPreview) {
      URL.revokeObjectURL(selectedPreview);
    }
  }, [selectedPreview]);

  useEffect(() => {
    let active = true;
    apiRequest("/api/settings/logo")
      .then(({ logoUrl }) => {
        if (active) {
          setCurrentLogo(logoUrl || "");
        }
      })
      .catch((requestError) => {
        console.error("Admin logo lookup failed:", requestError);
        if (active) {
          setError(requestError.message || "Unable to load the current logo.");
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

  const handleFileChange = (event) => {
    const file = event.target.files?.[0] || null;
    setError("");
    setNotice("");

    if (!file) {
      setSelectedFile(null);
      setSelectedPreview("");
      return;
    }
    if (!acceptedTypes.has(file.type)) {
      setSelectedFile(null);
      setSelectedPreview("");
      event.target.value = "";
      setError("Choose a JPG, PNG, or WEBP image.");
      return;
    }
    if (file.size > maximumFileSize) {
      setSelectedFile(null);
      setSelectedPreview("");
      event.target.value = "";
      setError("Logo image must be 5 MB or smaller.");
      return;
    }

    setSelectedFile(file);
    setSelectedPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!selectedFile) {
      setError("Choose a logo image before saving.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    const formData = new FormData();
    formData.append("logo", selectedFile);

    try {
      const result = await apiRequest("/api/settings/logo", {
        method: "PUT",
        body: formData
      });
      setCurrentLogo(result.logoUrl || "");
      setSelectedFile(null);
      setSelectedPreview("");
      if (fileInput.current) {
        fileInput.current.value = "";
      }
      window.dispatchEvent(new CustomEvent("site-logo-updated", {
        detail: { logoUrl: result.logoUrl }
      }));
      setNotice(result.message || "logo updated.");
    } catch (requestError) {
      setError(requestError.message || "Unable to update the logo.");
    } finally {
      setSaving(false);
    }
  };

  const previewSource = selectedPreview || logoSource(currentLogo);

  return (
    <main className="min-w-0 p-4 sm:p-8">
      <h1 className="text-2xl font-bold text-green-950 sm:text-3xl">Update Logo</h1>
      <p className="mt-2 text-gray-600">
        Update the logo shown in the public, customer, farmer.
      </p>

      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
      {notice && <p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-green-800">{notice}</p>}

      <section className="mt-6 max-w-2xl rounded-xl bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900">Current logo preview</h2>
        <div className="mt-4 flex min-h-40 items-center justify-center rounded-lg border border-gray-200 bg-green-50 p-6">
          {loading ? (
            <p className="text-sm text-gray-500">Loading logo...</p>
          ) : (
            <img
              src={previewSource}
              alt={selectedFile ? "Selected store logo preview" : "Current store logo"}
              className="h-32 w-32 object-contain"
            />
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="store-logo" className="block text-sm font-semibold text-gray-800">
              Choose a new logo
            </label>
            <input
              id="store-logo"
              ref={fileInput}
              name="logo"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="mt-2 block w-full rounded-lg border border-gray-300 p-2 text-sm"
            />
            <p className="mt-1 text-xs text-gray-500">JPG, PNG, or WEBP; maximum 5 MB.</p>
          </div>
          <button
            type="submit"
            disabled={saving || !selectedFile}
            className="rounded-lg bg-green-700 px-5 py-3 font-semibold text-white transition hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Saving..." : "Update logo"}
          </button>
        </form>
      </section>
    </main>
  );
}

export default AdminBranding;
