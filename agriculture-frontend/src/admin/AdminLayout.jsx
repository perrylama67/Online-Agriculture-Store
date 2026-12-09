import { useEffect } from "react";
import { useLocation } from "react-router";
import AdminSidebar from "./AdminSidebar";

function AdminLayout({ children }) {
  const location = useLocation();

  useEffect(() => {
    const sectionId = decodeURIComponent(location.hash.slice(1));
    if (!sectionId) {
      return undefined;
    }

    const frame = requestAnimationFrame(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth" });
    });
    return () => cancelAnimationFrame(frame);
  }, [location.hash, location.pathname]);

  return (
    <div className="flex min-h-screen bg-gray-100">
      <AdminSidebar />
      <main id="admin-content" className="min-w-0 flex-1">{children}</main>
    </div>
  );
}

export default AdminLayout;