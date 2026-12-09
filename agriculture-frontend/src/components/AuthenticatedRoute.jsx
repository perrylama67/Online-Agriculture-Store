import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router";
import { API_BASE_URL, clearAuthentication } from "../api.js";

function AuthenticatedRoute({ children, allowedRoles }) {
  const navigate = useNavigate();
  const [access, setAccess] = useState(() =>
    localStorage.getItem("token") ? "checking" : "denied"
  );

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
        const response = await fetch(`${API_BASE_URL}/api/profile`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await response.json().catch(() => ({}));
        if (localStorage.getItem("token") !== token) {
          return;
        }
        if (response.status === 401) {
          clearAuthentication();
          if (active) setAccess("denied");
          return;
        }
        if (!response.ok) {
          if (active) setAccess("error");
          return;
        }

        const userRole = String(data.user?.role || "").toUpperCase();
        localStorage.setItem("user", JSON.stringify(data.user));
        if (active) {
          setAccess(allowedRoles.includes(userRole) ? "allowed" : "denied");
        }
      } catch {
        if (active && localStorage.getItem("token") === token) setAccess("error");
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
  }, [allowedRoles, navigate]);

  if (access === "checking") {
    return <p className="p-8 text-center text-gray-600">Verifying your account...</p>;
  }
  if (access === "denied") {
    return <Navigate to="/login" replace />;
  }
  if (access === "error") {
    return <p role="alert" className="p-8 text-center text-red-700">Unable to verify your account. Please try again.</p>;
  }

  return children;
}

export default AuthenticatedRoute;
