import { Link, useLocation } from "react-router";
import { FiShoppingCart } from "react-icons/fi";
import ProfileMenu from "./ProfileMenu.jsx";
import NotificationMenu from "./NotificationMenu.jsx";
import { useRoleNavigation } from "../hooks/useRoleNavigation.js";

function Navbar() {
  const { authenticated, navigation, role } = useRoleNavigation();
  const location = useLocation();
  const isDashboardRoute = /^\/(?:admin|farmer|customer)(?:\/|$)/.test(location.pathname);

  if (location.pathname.startsWith("/farmer")) {
    if (!authenticated || role !== "FARMER") return null;

    return (
      <nav
        aria-label="Farmer account controls"
        className="dashboard-navbar relative z-30 flex h-16 items-center justify-between bg-green-500 px-4 text-white shadow-sm sm:px-8"
      >
        <Link to={navigation.home} className="text-xl font-bold sm:text-2xl">
          Online Agriculture Store
        </Link>
        <div className="flex items-center gap-2">
          <NotificationMenu />
          <ProfileMenu />
        </div>
      </nav>
    );
  }

  if (location.pathname.startsWith("/customer")) {
    if (!authenticated || !["CUSTOMER", "USER"].includes(role)) return null;

    return (
      <nav
        aria-label="Customer account controls"
        className="dashboard-navbar relative z-30 flex h-16 items-center justify-between bg-green-500 px-3 text-white shadow-sm sm:px-8"
      >
        <Link to={navigation.home} className="text-base font-bold sm:text-2xl">
          Online Agriculture Store
        </Link>
        <div className="dashboard-navbar-actions flex items-center justify-end gap-1 sm:gap-3">
          <Link
            to={navigation.cart}
            aria-label="Cart"
            className="flex items-center gap-1 rounded-full p-2 text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <FiShoppingCart aria-hidden="true" className="h-5 w-5" />
            <span className="hidden sm:inline">Cart</span>
          </Link>
          <NotificationMenu />
          <ProfileMenu />
        </div>
      </nav>
    );
  }

  return (
    <nav className={`${isDashboardRoute ? "dashboard-navbar" : ""} relative z-30 flex flex-wrap items-center justify-between gap-4 bg-green-500 px-5 py-4 text-white sm:px-8`}>
      <Link to={navigation.home} className="text-xl font-bold sm:text-2xl">
        Online Agriculture Store
      </Link>

      <div className={`${isDashboardRoute ? "dashboard-navbar-actions" : ""} flex flex-wrap items-center justify-end gap-3 sm:gap-6`}>
        <div className={isDashboardRoute ? "dashboard-navbar-links" : "contents"}>
          <Link to={navigation.home}>Home</Link>
          <Link to={navigation.products}>Products</Link>
          <Link to={navigation.about}>About</Link>
          <Link to={navigation.contact}>Contact</Link>
          <Link to={navigation.cart}>Cart</Link>
        </div>
        {authenticated ? (
          <ProfileMenu />
        ) : (
          <>
            <Link to="/login" className="font-semibold">Login</Link>
            <Link
              to="/register"
              className="rounded-lg bg-yellow-400 px-4 py-2 font-semibold text-green-900"
            >
              Register
            </Link>
          </>
        )}
      </div>
    </nav>
  );
}

export default Navbar;
