import {
  FiBell,
  FiClipboard,
  FiDollarSign,
  FiHelpCircle,
  FiHome,
  FiLogOut,
  FiMenu,
  FiPackage,
  FiPlusCircle,
  FiShoppingBag,
  FiShoppingCart,
  FiX,
} from "react-icons/fi";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { clearAuthentication } from "../api.js";

const menuItems = [
  { name: "Dashboard", path: "/farmer#farmer-home", icon: FiHome },
  { name: "My Products", path: "/farmer#farmer-products", activePaths: ["/farmer/products"], icon: FiPackage },
  { name: "Add Products", path: "/farmer/AddProduct", icon: FiPlusCircle },
  { name: "Marketplace", path: "/farmer#farmer-marketplace", icon: FiShoppingBag },
  { name: "Orders", path: "/farmer#farmer-orders", icon: FiShoppingCart },
  { name: "Product Requests", path: "/farmer#farmer-requests", icon: FiClipboard },
  { name: "My Earnings", path: "/farmer/transactions", activePaths: ["/farmer/transactions"], icon: FiDollarSign },
  { name: "Notifications", path: "/farmer#farmer-notifications", icon: FiBell },
  { name: "Help", path: "/farmer/contact", icon: FiHelpCircle },
];

function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isItemActive = (item) => {
    const [path, hash] = item.path.split("#");
    if (item.activePaths?.includes(location.pathname)) return true;
    const pathMatches = location.pathname === path;
    if (!pathMatches) return false;
    if (item.name === "Dashboard") return !location.hash || location.hash === `#${hash}`;
    return hash ? location.hash === `#${hash}` : true;
  };

  return (
    <aside className="w-full shrink-0 bg-green-950 text-white lg:fixed lg:bottom-0 lg:left-0 lg:top-16 lg:z-40 lg:w-64 lg:overflow-y-auto lg:overscroll-contain">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <div>
          <h2 className="text-xl font-bold">Farmer Dashboard</h2>
          <p className="mt-1 text-sm text-green-100/70">Manage your marketplace</p>
        </div>
        <button
          type="button"
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileOpen}
          aria-controls="farmer-sidebar-navigation"
          onClick={() => setMobileOpen((open) => !open)}
          className="rounded-lg p-2 text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white lg:hidden"
        >
          {mobileOpen ? <FiX aria-hidden="true" className="h-5 w-5" /> : <FiMenu aria-hidden="true" className="h-5 w-5" />}
        </button>
      </div>

      <nav
        id="farmer-sidebar-navigation"
        aria-label="Farmer dashboard navigation"
        className={`${mobileOpen ? "block" : "hidden"} p-3 lg:block`}
      >
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:flex lg:h-[calc(100vh-8.5rem)] lg:flex-col">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const active = isItemActive(item);
            return (
              <li key={item.name}>
                <Link
                  to={item.path}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition ${
                    active
                      ? "bg-green-700 text-white shadow-sm"
                      : "text-green-50/80 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
                  <span>{item.name}</span>
                </Link>
              </li>
            );
          })}
          <li className="col-span-2 sm:col-span-1 lg:mt-auto">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                clearAuthentication();
                navigate("/", { replace: true });
              }}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-medium text-green-50/80 transition hover:bg-white/10 hover:text-white"
            >
              <FiLogOut aria-hidden="true" className="h-5 w-5 shrink-0" />
              <span>Log out</span>
            </button>
          </li>
        </ul>
      </nav>
    </aside>
  );
}

export default Sidebar;
