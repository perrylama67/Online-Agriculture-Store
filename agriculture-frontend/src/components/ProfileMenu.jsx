import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { API_BASE_URL, clearAuthentication, getStoredUser } from "../api.js";
import NepalAddressFields from "./NepalAddressFields.jsx";
import ProfileAvatar from "./ProfileAvatar.jsx";

const blankForm = {
  name: "",
  email: "",
  phone: "",
  province: "",
  district: "",
  municipality: "",
  ward_number: "",
};

function roleLabel(role) {
  const normalizedRole = String(role || "").toLowerCase();
  return normalizedRole.charAt(0).toUpperCase() + normalizedRole.slice(1);
}

function profileAddressForm(user) {
  return {
    name: user?.name || "",
    email: user?.email || "",
    phone: user?.phone || "",
    province: user?.province || "",
    district: user?.district || "",
    municipality: user?.municipality || "",
    ward_number: user?.ward_number ? String(user.ward_number) : "",
  };
}

function ProfileMenu() {
  const navigate = useNavigate();
  const menuRef = useRef(null);
  const pictureInputRef = useRef(null);
  const [user, setUser] = useState(getStoredUser);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState("profile");
  const [requests, setRequests] = useState([]);
  const [form, setForm] = useState(blankForm);
  const [picture, setPicture] = useState(null);
  const [picturePreview, setPicturePreview] = useState("");
  const [removePicture, setRemovePicture] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadProfile = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      return;
    }

    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [profileResponse, requestsResponse] = await Promise.all([
        fetch(`${API_BASE_URL}/api/profile`, { headers }),
        fetch(`${API_BASE_URL}/api/profile/update-requests`, { headers }),
      ]);
      const profileData = await profileResponse.json().catch(() => ({}));
      const requestsData = await requestsResponse.json().catch(() => ({}));

      if (profileResponse.status === 401 || requestsResponse.status === 401) {
        clearAuthentication();
        return;
      }
      if (!profileResponse.ok) {
        throw new Error(profileData.message || "Unable to load your profile.");
      }
      if (!requestsResponse.ok) {
        throw new Error(requestsData.message || "Unable to load your update requests.");
      }

      if (localStorage.getItem("token") !== token) {
        return;
      }
      localStorage.setItem("user", JSON.stringify(profileData.user));
      setUser(profileData.user);
      setRequests(requestsData.requests || []);
      window.dispatchEvent(new Event("profile-change"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const refreshUser = () => {
      const storedUser = getStoredUser();
      setUser(storedUser);
      if (!localStorage.getItem("token")) {
        setRequests([]);
        setOpen(false);
        setView("profile");
      }
    };

    window.addEventListener("auth-change", refreshUser);
    window.addEventListener("storage", refreshUser);
    window.addEventListener("profile-change", refreshUser);
    return () => {
      window.removeEventListener("auth-change", refreshUser);
      window.removeEventListener("storage", refreshUser);
      window.removeEventListener("profile-change", refreshUser);
    };
  }, []);

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (!menuRef.current?.contains(event.target)) {
        setOpen(false);
        setView("profile");
      }
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, []);

  useEffect(() => {
    if (picturePreview) {
      return () => URL.revokeObjectURL(picturePreview);
    }
    return undefined;
  }, [picturePreview]);

  const isAdmin = String(user?.role || "").toLowerCase() === "admin";
  const pendingRequest = requests.some((request) => request.status === "Pending");
  const toggleMenu = () => {
    const opening = !open;
    setOpen(opening);
    if (opening) {
      setLoading(true);
      setError("");
      loadProfile().catch((requestError) => setError(requestError.message || "Unable to load your profile."));
    }
  };

  const startEditing = () => {
    setForm(profileAddressForm(user));
    setPicture(null);
    setPicturePreview("");
    setRemovePicture(false);
    setError("");
    setNotice("");
    setView("edit");
  };

  const handlePictureChange = (event) => {
    const selectedPicture = event.target.files?.[0];
    if (!selectedPicture) {
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(selectedPicture.type)) {
      setError("Choose a JPG, PNG, or WEBP image.");
      event.target.value = "";
      return;
    }
    if (selectedPicture.size > 2 * 1024 * 1024) {
      setError("Profile picture must be 2 MB or smaller.");
      event.target.value = "";
      return;
    }

    setError("");
    setPicture(selectedPicture);
    setPicturePreview(URL.createObjectURL(selectedPicture));
    setRemovePicture(false);
  };

  const handleSubmitRequest = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);

    try {
      const token = localStorage.getItem("token");
      if (!token) {
        clearAuthentication();
        return;
      }
      const body = new FormData();
      body.append("name", form.name.trim());
      body.append("email", form.email.trim());
      body.append("phone", form.phone.trim());
      body.append("province", form.province);
      body.append("district", form.district);
      body.append("municipality", form.municipality);
      body.append("ward_number", form.ward_number);
      body.append("removeProfilePicture", String(removePicture));
      if (picture) {
        body.append("profilePicture", picture);
      }

      const response = await fetch(`${API_BASE_URL}/api/profile/update-request`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Unable to submit your profile update.");
      }

      setNotice(data.message);
      setPicture(null);
      setPicturePreview("");
      setRemovePicture(false);
      setView("profile");
      window.dispatchEvent(new Event("notifications-change"));
      await loadProfile();
    } catch (requestError) {
      setError(requestError.message || "Unable to submit your profile update.");
    } finally {
      setSubmitting(false);
    }
  };

  const logout = () => {
    setOpen(false);
    clearAuthentication();
    navigate("/", { replace: true });
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        aria-label="Open profile"
        aria-expanded={open}
        onClick={toggleMenu}
        className="rounded-full outline-none ring-offset-2 focus-visible:ring-2 focus-visible:ring-white"
      >
        <ProfileAvatar
          src={user?.profile_picture}
          alt="Profile"
          className="h-10 w-10 border-2 border-white shadow-sm"
        />
      </button>

      {open && (
        <section
          aria-label="Profile menu"
          className="profile-card-enter absolute right-0 top-full z-50 mt-3 flex max-h-[82vh] w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-green-100 bg-white text-gray-800 shadow-2xl"
        >
          <div className="flex items-center gap-3 border-b border-green-100 bg-green-50 p-4">
            <ProfileAvatar
              src={user?.profile_picture}
              alt={`${user?.name || "Your"} profile`}
              className="h-14 w-14 shrink-0 border-2 border-white shadow"
            />
            <div className="min-w-0">
              <h2 className="truncate font-bold text-green-950">{user?.name || "Your profile"}</h2>
              <p className="truncate text-sm text-gray-600">{user?.email || ""}</p>
              <p className="text-xs font-semibold text-green-800">{roleLabel(user?.role)}</p>
            </div>
          </div>

          {(!isAdmin || loading || error || notice) && (
            <div className="overflow-y-auto p-4">
            {loading && <p className="text-sm text-gray-500">Loading profile...</p>}
            {error && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            {notice && <p role="status" className="mb-3 rounded-lg bg-green-50 p-3 text-sm text-green-800">{notice}</p>}

            {view === "profile" ? (
              <>
                {!isAdmin && !loading && (
                  <dl className="space-y-2 text-sm">
                    <div><dt className="font-semibold text-gray-500">Phone</dt><dd className="break-words">{user?.phone || "Not provided"}</dd></div>
                    <div><dt className="font-semibold text-gray-500">Address</dt><dd className="break-words">{user?.address || "Not provided"}</dd></div>
                  </dl>
                )}

                {!isAdmin && (
                  <>
                    <div className="mt-4 border-t border-gray-100 pt-4">
                      <div className="mb-2 flex items-center justify-between">
                        <h3 className="font-semibold text-green-950">Profile update status</h3>
                        {pendingRequest && <span className="text-xs text-amber-700">One request pending</span>}
                      </div>
                      {requests.length === 0 && <p className="text-sm text-gray-500">No profile update requests.</p>}
                      <ul className="space-y-2">
                        {requests.map((request) => (
                          <li key={request.id} className="rounded-lg border border-gray-100 p-3 text-sm">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-gray-500">{new Date(request.created_at).toLocaleDateString()}</span>
                              <span className={`rounded-full px-2 py-1 text-xs font-semibold ${
                                request.status === "Approved"
                                  ? "bg-green-100 text-green-800"
                                  : request.status === "Rejected"
                                    ? "bg-red-100 text-red-700"
                                    : "bg-amber-100 text-amber-800"
                              }`}>{request.status}</span>
                            </div>
                            {request.status === "Rejected" && request.rejection_reason && (
                              <p className="mt-2 text-red-700">Reason: {request.rejection_reason}</p>
                            )}
                            {request.remove_profile_picture && (
                              <p className="mt-1 text-gray-600">Requested profile picture removal</p>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      disabled={pendingRequest || loading}
                      onClick={startEditing}
                      className="mt-4 w-full rounded-lg bg-green-700 px-4 py-2.5 font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {pendingRequest ? "Update pending approval" : "Edit Profile"}
                    </button>
                  </>
                )}
              </>
            ) : (
              <form onSubmit={handleSubmitRequest} className="space-y-3">
                <p className="text-sm text-gray-600">
                  Changes are applied only after an administrator approves this request.
                </p>
                <label className="block text-sm font-semibold">
                  Full name
                  <input
                    required
                    maxLength="100"
                    value={form.name}
                    onChange={(event) => setForm((previous) => ({ ...previous, name: event.target.value }))}
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 font-normal"
                  />
                </label>
                <label className="block text-sm font-semibold">
                  Email
                  <input
                    required
                    type="email"
                    maxLength="150"
                    value={form.email}
                    onChange={(event) => setForm((previous) => ({ ...previous, email: event.target.value }))}
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 font-normal"
                  />
                </label>
                <label className="block text-sm font-semibold">
                  Phone
                  <input
                    maxLength="20"
                    value={form.phone}
                    onChange={(event) => setForm((previous) => ({ ...previous, phone: event.target.value }))}
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 font-normal"
                  />
                </label>
                <NepalAddressFields
                  idPrefix="profile-address"
                  value={form}
                  required={false}
                  onChange={(addressFields) => setForm((previous) => ({
                    ...previous,
                    ...addressFields,
                  }))}
                />
                <div className="flex items-center gap-3 rounded-lg bg-green-50 p-3">
                  <ProfileAvatar
                    src={picturePreview || (removePicture ? null : user?.profile_picture)}
                    alt="New profile picture preview"
                    className="h-14 w-14 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <label className="cursor-pointer text-sm font-semibold text-green-800 hover:underline">
                      {picture ? "Choose another picture" : "Choose profile picture"}
                      <input
                        ref={pictureInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handlePictureChange}
                        className="sr-only"
                      />
                    </label>
                    <p className="text-xs text-gray-500">JPG, PNG, or WEBP; up to 2 MB.</p>
                    {user?.profile_picture && (
                      <button
                        type="button"
                        onClick={() => {
                          setPicture(null);
                          setPicturePreview("");
                          setRemovePicture(!removePicture);
                          if (pictureInputRef.current) pictureInputRef.current.value = "";
                        }}
                        className="mt-1 text-xs font-semibold text-red-700 hover:underline"
                      >
                        {removePicture ? "Keep current picture" : "Request picture removal"}
                      </button>
                    )}
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-green-700 px-4 py-2.5 font-semibold text-white hover:bg-green-800 disabled:opacity-50"
                >
                  {submitting ? "Submitting..." : "Submit for Approval"}
                </button>
                <button
                  type="button"
                  onClick={() => setView("profile")}
                  className="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
              </form>
            )}
            </div>
          )}

          <div className="border-t border-gray-100 p-3">
            <button
              type="button"
              onClick={logout}
              className="w-full rounded-lg px-4 py-2.5 text-left font-semibold text-red-700 hover:bg-red-50"
            >
              Logout
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

export default ProfileMenu;
