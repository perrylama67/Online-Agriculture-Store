import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import AdminSidebar from "./AdminSidebar";
import { apiRequest } from "../api.js";
import { Link } from "react-router";

function AdminDashboard() {
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState("");
  const [notifications, setNotifications] = useState([]);
  const [notificationError, setNotificationError] = useState("");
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
  }, [location.hash]);

  useEffect(() => {
    const loadOverview = async () => {
      try {
        setOverview(await apiRequest("/api/admin/overview"));
      } catch (requestError) {
        console.error("Admin dashboard error:", requestError);
        setError(requestError.message || "Unable to load dashboard.");
      }
    };

    const loadNotifications = async () => {
      try {
        const { notifications: userNotifications } = await apiRequest("/api/notifications");
        setNotifications(userNotifications);
      } catch (requestError) {
        console.error("Admin notification lookup error:", requestError);
        setNotificationError(requestError.message || "Unable to load notifications.");
      }
    };

    loadOverview();
    loadNotifications();
  }, []);

  const markNotificationsAsRead = async () => {
    try {
      await apiRequest("/api/notifications/read-all", { method: "PUT" });
      setNotifications((current) => current.map((notification) => ({
        ...notification,
        is_read: 1,
      })));
    } catch (requestError) {
      setNotificationError(requestError.message || "Unable to update notifications.");
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-100">

      {/* Left sidebar */}
      <AdminSidebar />

      {/* Main dashboard content */}
      <div id="admin-home" className="flex-1 p-8">
        <h1 className="text-3xl font-bold text-green-900">
          Admin Dashboard
        </h1>

        <p className="mt-3 text-gray-600">
          Welcome to Online Agriculture Store Admin Panel.
        </p>
        <Link
          to="/admin/profile-update-requests"
          className="mt-5 inline-flex rounded-lg bg-green-700 px-5 py-3 font-semibold text-white hover:bg-green-800"
        >
          Profile Update Requests
        </Link>
        {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}

        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ["Registered Users", overview?.users],
            ["Products", overview?.products],
            ["Orders", overview?.orders],
            ["Pending Product Reviews", overview?.pendingProducts],
          ].map(([label, count]) => (
            <section key={label} className="rounded-xl bg-white p-6 shadow-sm">
              <h2 className="text-sm font-semibold uppercase text-gray-500">{label}</h2>
              <p className="mt-2 text-3xl font-bold text-green-800">
                {count ?? "—"}
              </p>
            </section>
          ))}
        </div>

        <section className="mt-8 rounded-xl bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold text-gray-800">Notifications</h2>
              <p className="mt-1 text-sm text-gray-500">
                {notifications.filter((notification) => !notification.is_read).length} unread
              </p>
            </div>
            <button
              type="button"
              onClick={markNotificationsAsRead}
              disabled={!notifications.some((notification) => !notification.is_read)}
              className="rounded-lg border border-green-700 px-4 py-2 text-sm font-medium text-green-800 hover:bg-green-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Mark all as read
            </button>
          </div>
          {notificationError && (
            <p role="alert" className="mt-4 text-red-700">{notificationError}</p>
          )}
          {notifications.length === 0 ? (
            <p className="mt-5 text-gray-600">No notifications.</p>
          ) : (
            <ul className="mt-5 divide-y divide-gray-100">
              {notifications.slice(0, 8).map((notification) => (
                <li
                  key={notification.id}
                  className={`py-3 ${notification.is_read ? "text-gray-500" : "font-medium text-gray-900"}`}
                >
                  <p>{notification.message}</p>
                  <time className="mt-1 block text-xs text-gray-500">
                    {new Date(notification.created_at).toLocaleString()}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

    </div>
  );
}

export default AdminDashboard;