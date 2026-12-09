import { useCallback, useEffect, useState } from "react";
import { API_BASE_URL } from "../api.js";

function ProfileUpdateStatus() {
  const [requests, setRequests] = useState([]);
  const [error, setError] = useState("");

  const loadRequests = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/profile/update-requests`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Unable to load profile update status.");
      }
      if (localStorage.getItem("token") === token) {
        setRequests(data.requests || []);
        setError("");
      }
    } catch (requestError) {
      setError(requestError.message || "Unable to load profile update status.");
    }
  }, []);

  useEffect(() => {
    void loadRequests();
    window.addEventListener("profile-change", loadRequests);
    window.addEventListener("auth-change", loadRequests);
    return () => {
      window.removeEventListener("profile-change", loadRequests);
      window.removeEventListener("auth-change", loadRequests);
    };
  }, [loadRequests]);

  if (error) {
    return <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>;
  }
  if (requests.length === 0) {
    return <p className="mt-4 text-sm text-gray-500">No profile update requests.</p>;
  }

  return (
    <div className="mt-5 border-t border-gray-100 pt-4">
      <h3 className="font-semibold text-green-900">Profile update status</h3>
      <ul className="mt-2 space-y-2">
        {requests.map((request) => (
          <li key={request.id} className="rounded-lg bg-green-50 p-3 text-sm">
            <p className="font-semibold">{request.status} · {new Date(request.created_at).toLocaleDateString()}</p>
            <p className="mt-1 text-gray-700">
              {request.status === "Pending"
                ? "Your profile update request is awaiting admin approval."
                : request.status === "Approved"
                  ? "Your profile has been successfully updated."
                  : "Your profile update request was rejected."}
            </p>
            {request.status === "Rejected" && request.rejection_reason && (
              <p className="mt-1 text-red-700">Reason: {request.rejection_reason}</p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default ProfileUpdateStatus;
