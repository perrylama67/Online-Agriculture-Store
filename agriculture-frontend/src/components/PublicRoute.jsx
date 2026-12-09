import { Navigate, Outlet, useLocation } from "react-router";
import { useRoleNavigation } from "../hooks/useRoleNavigation.js";
import { getRoleNavigation } from "../navigation.js";

function destinationForPath(pathname) {
  if (pathname === "/products" || pathname.startsWith("/product/")) {
    return "products";
  }
  if (pathname === "/about") {
    return "about";
  }
  if (pathname === "/contact") {
    return "contact";
  }
  if (pathname === "/cart" || pathname === "/checkout") {
    return "cart";
  }
  return "home";
}

function PublicRoute() {
  const location = useLocation();
  const { role: currentRole } = useRoleNavigation();
  const authenticated = Boolean(localStorage.getItem("token"));
  const role = authenticated ? currentRole : "";
  const navigation = getRoleNavigation(role);

  if (authenticated && role && navigation.home !== "/") {
    return <Navigate to={navigation[destinationForPath(location.pathname)]} replace />;
  }

  return <Outlet />;
}

export default PublicRoute;
