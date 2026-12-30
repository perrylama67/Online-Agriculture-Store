import { NavLink, useNavigate } from "react-router";
import { clearAuthentication } from "../api.js";
import { useState } from "react";
import { FiMenu, FiX } from "react-icons/fi";

function AdminSidebar() {
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const menuItems = [
    { name: "Dashboard", path: "/admin" },
    { name: "Manage Users", path: "/admin/users" },
    { name: "Manage Products", path: "/admin/products" },
    { name: "Profile Update Requests", path: "/admin/profile-update-requests" },
    { name: "Categories", path: "/admin/categories" },
    { name: "Reports", path: "/admin/reports" },
    { name: "Manage Logo", path: "/admin/settings/branding" },
    { name: "Manage Hero Images", path: "/admin/settings/hero-images" },
  ];

  return (
    <aside className="w-full bg-green-900 p-5 text-white lg:fixed lg:bottom-0 lg:left-0 lg:top-16 lg:z-40 lg:w-64 lg:overflow-y-auto lg:overscroll-contain">
      <div className="mb-6 flex items-center justify-between gap-4">
        <h2 className="text-2xl font-bold">Welcome Admin</h2>
        <button
          type="button"
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileOpen}
          aria-controls="admin-sidebar-navigation"
          onClick={() => setMobileOpen((open) => !open)}
          className="rounded-lg p-2 text-white transition hover:bg-green-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white lg:hidden"
        >
          {mobileOpen ? <FiX aria-hidden="true" className="h-5 w-5" /> : <FiMenu aria-hidden="true" className="h-5 w-5" />}
        </button>
      </div>

      <nav
        id="admin-sidebar-navigation"
        aria-label="Admin dashboard navigation"
        className={`${mobileOpen ? "flex" : "hidden"} flex-col gap-3 lg:flex`}
      >
        {menuItems.map((item) => (
          <NavLink
            key={item.name}
            to={item.path}
            end={item.path === "/admin"}
            className={({ isActive }) =>
              `block rounded-lg px-4 py-3 transition ${
                isActive
                  ? "bg-green-600 text-white"
                  : "text-green-100 hover:bg-green-800"
              }`
            }
          >
            {item.name}
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            clearAuthentication();
            navigate("/", { replace: true });
          }}
          className="mt-4 rounded-lg px-4 py-3 text-left text-green-100 transition hover:bg-green-800"
        >
          Log out
        </button>
      </nav>
    </aside>
  );
}

export default AdminSidebar;