import { useCallback, useEffect, useState } from "react";
import { API_BASE_URL } from "../api.js";
import ProfileAvatar from "../components/ProfileAvatar.jsx";

function ProfileUpdateRequests() {
  const [status, setStatus] = useState("Pending");
  const [requests, setRequests] = useState([]);
  const [reasons, setReasons] = useState({});
  const [loading, setLoading] = useState(true);
  const [reviewingId, setReviewingId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadRequests = useCallback(async () => {
    try {
      const statusQuery = status === "All" ? "" : `?status=${status}`;
      const response = await fetch(
        `${API_BASE_URL}/api/admin/profile-update-requests${statusQuery}`,
        { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Unable to load profile update requests.");
      }
      setRequests(data.requests || []);
    } catch (requestError) {
      setError(requestError.message || "Unable to load profile update requests.");
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const reviewRequest = async (request, decision) => {
    const reason = reasons[request.id]?.trim() || "";
    if (decision === "reject" && !reason) {
      setError("Enter a reason before rejecting a request.");
      return;
    }

    setReviewingId(request.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/profile-update-requests/${request.id}/${decision}`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
            ...(decision === "reject" ? { "Content-Type": "application/json" } : {}),
          },
          ...(decision === "reject" ? { body: JSON.stringify({ reason }) } : {}),
        }
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || `Unable to ${decision} this request.`);
      }

      setNotice(data.message);
      await loadRequests();
    } catch (requestError) {
      setError(requestError.message || `Unable to ${decision} this request.`);
    } finally {
      setReviewingId(null);
    }
  };

  return (
    <div className="min-w-0 p-4 sm:p-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-green-950 sm:text-3xl">Profile Update Requests</h1>
          <p className="mt-1 text-gray-600">Compare the approved profile with each requested change.</p>
        </div>
        <label className="text-sm font-semibold text-gray-700">
          Request status
          <select
            value={status}
            onChange={(event) => {
              setLoading(true);
              setError("");
              setStatus(event.target.value);
            }}
            className="ml-2 rounded-lg border border-gray-300 bg-white px-3 py-2"
          >
            <option>Pending</option>
            <option>Approved</option>
            <option>Rejected</option>
            <option>All</option>
          </select>
        </label>
      </header>

      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
      {notice && <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 text-green-800">{notice}</p>}
      {loading && <p className="py-8 text-center text-gray-500">Loading requests...</p>}
      {!loading && requests.length === 0 && (
        <p className="rounded-xl bg-white p-8 text-center text-gray-500 shadow-sm">No {status.toLowerCase()} profile update requests.</p>
      )}

      <div className="space-y-5">
        {requests.map((request) => {
          const nextPicture = request.remove_profile_picture
            ? null
            : request.requested_profile_picture || request.current_profile_picture;
          return (
            <article key={request.id} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
                <div className="flex items-center gap-3">
                  <ProfileAvatar
                    src={request.current_profile_picture}
                    alt={`${request.current_name} profile`}
                    className="h-12 w-12"
                  />
                  <div>
                    <h2 className="font-bold text-gray-900">{request.current_name}</h2>
                    <p className="text-sm text-gray-600">
                      {request.current_email} · Account #{request.user_id}
                    </p>
                    <p className="text-xs text-gray-500">Account role: {request.account_role}</p>
                    <p className="text-xs text-gray-500">
                      Submitted {new Date(request.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
                <span className={`rounded-full px-3 py-1 text-sm font-semibold ${
                  request.status === "Approved"
                    ? "bg-green-100 text-green-800"
                    : request.status === "Rejected"
                      ? "bg-red-100 text-red-700"
                      : "bg-amber-100 text-amber-800"
                }`}>{request.status}</span>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <section className="rounded-xl bg-gray-50 p-4">
                  <h3 className="mb-3 font-semibold text-gray-800">Currently approved</h3>
                  <dl className="space-y-2 break-words text-sm">
                    <div><dt className="font-semibold text-gray-500">Name</dt><dd>{request.current_name}</dd></div>
                    <div><dt className="font-semibold text-gray-500">Email</dt><dd>{request.current_email}</dd></div>
                    <div><dt className="font-semibold text-gray-500">Phone</dt><dd>{request.current_phone || "Not provided"}</dd></div>
                    <div><dt className="font-semibold text-gray-500">Address</dt><dd>{request.current_address || "Not provided"}</dd></div>
                    <div><dt className="font-semibold text-gray-500">Account role (unchanged)</dt><dd>{request.account_role}</dd></div>
                  </dl>
                  <ProfileAvatar
                    src={request.current_profile_picture}
                    alt="Current profile picture"
                    className="mt-3 h-16 w-16"
                  />
                </section>

                <section className="rounded-xl bg-green-50 p-4">
                  <h3 className="mb-3 font-semibold text-green-950">Requested changes</h3>
                  <dl className="space-y-2 break-words text-sm">
                    <div><dt className="font-semibold text-green-800">Name</dt><dd>{request.requested_name}</dd></div>
                    <div><dt className="font-semibold text-green-800">Email</dt><dd>{request.requested_email}</dd></div>
                    <div><dt className="font-semibold text-green-800">Phone</dt><dd>{request.requested_phone || "Not provided"}</dd></div>
                    <div><dt className="font-semibold text-green-800">Address</dt><dd>{request.requested_address || "Not provided"}</dd></div>
                    {request.remove_profile_picture && (
                      <p className="font-semibold text-amber-800">User requested picture removal.</p>
                    )}
                  </dl>
                  <ProfileAvatar
                    src={nextPicture}
                    alt="Requested profile picture"
                    className="mt-3 h-16 w-16"
                  />
                </section>
              </div>

              {request.status === "Rejected" && request.rejection_reason && (
                <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
                  Rejection reason: {request.rejection_reason}
                </p>
              )}
              {request.status === "Pending" && (
                <div className="mt-5 flex flex-col gap-3 border-t border-gray-100 pt-4 sm:flex-row sm:items-end">
                  <label className="flex-1 text-sm font-semibold text-gray-700">
                    Rejection reason (required to reject)
                    <textarea
                      rows="2"
                      maxLength="1000"
                      value={reasons[request.id] || ""}
                      onChange={(event) => setReasons((previous) => ({
                        ...previous,
                        [request.id]: event.target.value,
                      }))}
                      className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 font-normal"
                    />
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={reviewingId === request.id}
                      onClick={() => reviewRequest(request, "approve")}
                      className="rounded-lg bg-green-700 px-4 py-2.5 font-semibold text-white hover:bg-green-800 disabled:opacity-50"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={reviewingId === request.id}
                      onClick={() => reviewRequest(request, "reject")}
                      className="rounded-lg bg-red-700 px-4 py-2.5 font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

export default ProfileUpdateRequests;
