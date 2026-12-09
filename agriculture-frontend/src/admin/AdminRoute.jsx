import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { API_BASE_URL, clearAuthentication, getStoredUser } from "../api.js";

function AdminRoute({ children }) {
  const navigate = useNavigate();
  const [access, setAccess] = useState(() =>
    localStorage.getItem("token") ? "checking" : "denied"
  );
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const verify = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        if (active) setAccess("denied");
        return;
      }

      if (active) setAccess("checking");
      try {
        const response = await fetch(`${API_BASE_URL}/api/admin/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await response.json().catch(() => ({}));
        if (localStorage.getItem("token") !== token) {
          return;
        }
        if (response.status === 401 || response.status === 403) {
          if (response.status === 401 || String(getStoredUser()?.role || "").toLowerCase() === "admin") {
            clearAuthentication();
          }
          if (active) setAccess("denied");
          return;
        }
        if (!response.ok) {
          throw new Error(data.message || "Unable to verify administrator access.");
        }
        if (active) {
          setAccess(String(data.user?.role).toLowerCase() === "admin" ? "allowed" : "denied");
        }
      } catch (requestError) {
        if (active && localStorage.getItem("token") === token) {
          setError(requestError.message || "Unable to verify administrator access.");
          setAccess("error");
        }
      }
    };

    const handleAuthChange = () => {
      if (localStorage.getItem("token")) void verify();
    };
    const handleStorageChange = () => {
      if (!localStorage.getItem("token")) {
        navigate("/", { replace: true });
        return;
      }
      void verify();
    };

    void verify();
    window.addEventListener("auth-change", handleAuthChange);
    window.addEventListener("storage", handleStorageChange);

    return () => {
      active = false;
      window.removeEventListener("auth-change", handleAuthChange);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [navigate]);

  if (access === "checking") {
    return <p className="p-8 text-center text-gray-600">Verifying administrator access...</p>;
  }

  if (access === "denied") {
    return <Navigate to="/login" replace />;
  }

  if (access === "error") {
    return (
      <div role="alert" className="mx-auto max-w-xl p-8 text-center text-red-700">
        <p>{error}</p>
        <Link to="/login" className="mt-4 inline-block font-semibold text-green-700">
          Return to login
        </Link>
      </div>
    );
  }

  return children;
}

export default AdminRoute;
