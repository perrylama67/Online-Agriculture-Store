import { useEffect, useState } from "react";
import { getStoredUser } from "../api.js";
import { getRoleNavigation } from "../navigation.js";

function readAuthNavigation() {
  const authenticated = Boolean(localStorage.getItem("token"));
  const role = authenticated
    ? String(getStoredUser()?.role || "").trim().toUpperCase()
    : "";

  return {
    authenticated,
    role,
    navigation: getRoleNavigation(role),
  };
}

export function useRoleNavigation() {
  const [authNavigation, setAuthNavigation] = useState(readAuthNavigation);

  useEffect(() => {
    const refresh = () => setAuthNavigation(readAuthNavigation());
    window.addEventListener("auth-change", refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("profile-change", refresh);

    return () => {
      window.removeEventListener("auth-change", refresh);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("profile-change", refresh);
    };
  }, []);

  return authNavigation;
}
