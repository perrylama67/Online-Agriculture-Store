import { useState } from "react";
import { FiMenu, FiX } from "react-icons/fi";
import { Link, useLocation, useNavigate } from "react-router";
import { clearAuthentication } from "../api.js";

const menuItems = [
  { label: "Dashboard", hash: "dashboard" },
  { label: "Products", hash: "products" },
  { label: "My Orders", hash: "orders" },
  { label: "Farmer Details", hash: "farmer" },
  { label: "Payments", hash: "payments" },
  { label: "About Us", hash: "about" },
  { label: "Contact Us", hash: "contact" },
];

function CustomerPageLayout({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const activeHash = location.hash.slice(1);

  return (
    <div className="min-h-screen bg-gray-100 lg:flex">
      <aside className="w-full bg-green-950 text-white lg:fixed lg:bottom-0 lg:left-0 lg:top-16 lg:z-40 lg:flex lg:w-64 lg:flex-col lg:overflow-y-auto lg:overscroll-contain">
        <div className="flex justify-end p-3">
          <button
            type="button"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            aria-controls="customer-sidebar-navigation"
            onClick={() => setMobileOpen((open) => !open)}
            className="rounded-lg p-2 text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white lg:hidden"
          >
            {mobileOpen ? <FiX aria-hidden="true" className="h-5 w-5" /> : <FiMenu aria-hidden="true" className="h-5 w-5" />}
          </button>
        </div>

        <nav
          id="customer-sidebar-navigation"
          aria-label="Customer dashboard navigation"
          className={`${mobileOpen ? "block" : "hidden"} flex-1 p-4 lg:flex lg:flex-col`}
        >
          <ul className="space-y-2 lg:flex lg:flex-1 lg:flex-col">
            {menuItems.map((item) => {
              const active = location.pathname === "/customer"
                && (activeHash === item.hash || (!activeHash && item.hash === "dashboard"));
              return (
                <li key={item.hash}>
                  <Link
                    to={`/customer#${item.hash}`}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={`block rounded-lg px-4 py-3 font-medium ${
                      active ? "bg-green-700" : "hover:bg-green-800"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
            <li className="lg:mt-auto">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  clearAuthentication();
                  navigate("/", { replace: true });
                }}
                className="block w-full rounded-lg px-4 py-3 text-left font-medium hover:bg-green-800"
              >
                Logout
              </button>
            </li>
          </ul>
        </nav>
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export default CustomerPageLayout;
