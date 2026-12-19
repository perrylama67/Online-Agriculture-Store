import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import NepalAddressFields from "../components/NepalAddressFields.jsx";
import { apiRequest, getProfilePictureUrl } from "../api.js";

const fieldClassName =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 font-normal";
const editableFields = [
  "name",
  "email",
  "phone",
  "age",
  "gender",
  "role",
  "province",
  "district",
  "municipality",
  "ward_number"
];

function EditUser() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [userState, setUserState] = useState({ id: null, user: null, error: "" });
  const [form, setForm] = useState(null);
  const [profilePicture, setProfilePicture] = useState(null);
  const [picturePreview, setPicturePreview] = useState("");
  const [removePicture, setRemovePicture] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    apiRequest(`/api/admin/users/${encodeURIComponent(id)}`)
      .then(({ user }) => {
        if (!active) return;
        setUserState({ id, user, error: "" });
        setForm({
          name: user.name || "",
          email: user.email || "",
          phone: user.phone || "",
          age: String(user.age ?? ""),
          gender: user.gender || "",
          role: String(user.role || "").toLowerCase(),
          province: user.province || "",
          district: user.district || "",
          municipality: user.municipality || "",
          ward_number: user.ward_number == null ? "" : String(user.ward_number)
        });
        setPicturePreview(
          user.profile_picture ? getProfilePictureUrl(user.profile_picture) : ""
        );
      })
      .catch((requestError) => {
        if (active) {
          setUserState({
            id,
            user: null,
            error: requestError.message || "Unable to load user details."
          });
        }
      });

    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (!picturePreview.startsWith("blob:")) return undefined;
    return () => URL.revokeObjectURL(picturePreview);
  }, [picturePreview]);

  const loading = userState.id !== id;
  const user = loading ? null : userState.user;
  const loadError = loading ? "" : userState.error;

  const handlePictureChange = (event) => {
    const selectedPicture = event.target.files?.[0];
    if (!selectedPicture) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(selectedPicture.type)) {
      setError("Choose a JPG, PNG, or WEBP profile picture.");
      event.target.value = "";
      return;
    }
    if (selectedPicture.size > 2 * 1024 * 1024) {
      setError("Profile picture must be 2 MB or smaller.");
      event.target.value = "";
      return;
    }

    setError("");
    setProfilePicture(selectedPicture);
    setPicturePreview(URL.createObjectURL(selectedPicture));
    setRemovePicture(false);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!user || !form) return;

    setSaving(true);
    setError("");
    try {
      const body = new FormData();
      editableFields.forEach((field) => body.append(field, String(form[field] ?? "")));
      body.append("removeProfilePicture", String(removePicture));
      if (profilePicture) body.append("profilePicture", profilePicture);

      const result = await apiRequest(`/api/admin/users/${user.id}`, {
        method: "PUT",
        body
      });
      navigate("/admin/users", {
        replace: true,
        state: { notice: result.message || "User details updated." }
      });
    } catch (requestError) {
      setError(requestError.message || "Unable to update this user.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6">
      <Link to="/admin/users" className="font-semibold text-green-800 hover:underline">
        ← Back to Manage Users
      </Link>
      <h1 className="mt-4 text-3xl font-bold text-green-800">Edit User</h1>
      <p className="mt-2 text-gray-600">Update the selected user’s account and address information.</p>

      {loading && <p className="mt-6 text-gray-600">Loading user details...</p>}
      {loadError && <p role="alert" className="mt-6 rounded-lg bg-red-100 p-3 text-red-800">{loadError}</p>}
      {user && form && (
        <form onSubmit={handleSave} className="mt-6 space-y-5 rounded-xl bg-white p-6 shadow-sm sm:p-8">
          {error && <p role="alert" className="rounded-lg bg-red-100 p-3 text-red-800">{error}</p>}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-semibold text-gray-700">
              Name
              <input
                required
                minLength="2"
                maxLength="100"
                value={form.name}
                onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                className={fieldClassName}
              />
            </label>
            <label className="text-sm font-semibold text-gray-700">
              Email
              <input
                required
                type="email"
                maxLength="150"
                value={form.email}
                onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                className={fieldClassName}
              />
            </label>
            <label className="text-sm font-semibold text-gray-700">
              Phone
              <input
                required
                type="tel"
                pattern="(?:\+977)?9\d{9}"
                maxLength="14"
                value={form.phone}
                onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
                className={fieldClassName}
              />
            </label>
            <label className="text-sm font-semibold text-gray-700">
              Age
              <input
                required
                type="number"
                min="13"
                max="120"
                step="1"
                value={form.age}
                onChange={(event) => setForm((current) => ({ ...current, age: event.target.value }))}
                className={fieldClassName}
              />
            </label>
            <label className="text-sm font-semibold text-gray-700">
              Gender
              <select
                required
                value={form.gender}
                onChange={(event) => setForm((current) => ({ ...current, gender: event.target.value }))}
                className={fieldClassName}
              >
                <option value="">Select gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </label>
            <label className="text-sm font-semibold text-gray-700">
              Role
              <select
                required
                value={form.role}
                onChange={(event) => setForm((current) => ({ ...current, role: event.target.value }))}
                className={fieldClassName}
              >
                <option value="customer">Customer</option>
                <option value="user">Customer (legacy role)</option>
                <option value="farmer">Farmer</option>
              </select>
            </label>
          </div>

          <fieldset className="rounded-xl border border-gray-200 p-4">
            <legend className="px-2 text-sm font-semibold text-gray-700">Profile picture</legend>
            <div className="flex flex-wrap items-center gap-4">
              {picturePreview && !removePicture ? (
                <img src={picturePreview} alt="Profile preview" className="h-20 w-20 rounded-full object-cover" />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gray-100 text-sm text-gray-500">
                  No picture
                </div>
              )}
              <div className="space-y-2">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePictureChange}
                  className="block max-w-full text-sm"
                />
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={removePicture}
                    disabled={Boolean(profilePicture)}
                    onChange={(event) => setRemovePicture(event.target.checked)}
                  />
                  Remove current profile picture
                </label>
              </div>
            </div>
          </fieldset>

          <fieldset className="rounded-xl border border-gray-200 p-4">
            <legend className="px-2 text-sm font-semibold text-gray-700">Nepal address</legend>
            <NepalAddressFields
              value={form}
              onChange={(address) => setForm((current) => ({ ...current, ...address }))}
              idPrefix={`admin-user-${user.id}`}
            />
          </fieldset>

          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
            <Link
              to="/admin/users"
              className="rounded-lg border border-gray-300 px-4 py-2 font-semibold text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-green-700 px-5 py-2 font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default EditUser;
