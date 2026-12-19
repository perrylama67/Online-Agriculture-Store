import { useCallback, useEffect, useRef, useState } from "react";
import { FiBell } from "react-icons/fi";
import { apiRequest } from "../api.js";

function NotificationMenu() {
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [markingRead, setMarkingRead] = useState(false);
  const [error, setError] = useState("");
  const menuRef = useRef(null);
  const unreadCount = notifications.filter((notification) => !notification.is_read).length;

  const loadNotifications = useCallback(async () => {
    try {
      const result = await apiRequest("/api/notifications");
      setNotifications(result.notifications);
      setError("");
    } catch (requestError) {
      setError(requestError.message || "Unable to load notifications.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest("/api/notifications")
      .then((result) => {
        if (!active) return;
        setNotifications(result.notifications);
        setError("");
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || "Unable to load notifications.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const refreshNotifications = () => loadNotifications();
    window.addEventListener("notifications-change", refreshNotifications);
    const interval = window.setInterval(refreshNotifications, 30000);
    const refreshOnFocus = () => {
      if (document.visibilityState === "visible") refreshNotifications();
    };
    document.addEventListener("visibilitychange", refreshOnFocus);
    return () => {
      window.removeEventListener("notifications-change", refreshNotifications);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshOnFocus);
    };
  }, [loadNotifications]);

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (!menuRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  const markAllRead = async () => {
    setMarkingRead(true);
    setError("");
    try {
      await apiRequest("/api/notifications/read-all", { method: "PUT" });
      setNotifications((current) => current.map((notification) => ({
        ...notification,
        is_read: 1,
      })));
      window.dispatchEvent(new Event("notifications-change"));
    } catch (requestError) {
      setError(requestError.message || "Unable to update notifications.");
    } finally {
      setMarkingRead(false);
    }
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
        aria-expanded={open}
        onClick={() => {
          const opening = !open;
          setOpen(opening);
          if (opening) loadNotifications();
        }}
        className="relative rounded-full p-2.5 text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        <FiBell aria-hidden="true" className="h-5 w-5" />
        {unreadCount > 0 && (
          <span
            aria-live="polite"
            className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold leading-none text-green-950 ring-2 ring-green-950"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <section
          aria-label="Notifications"
          className="absolute right-0 top-full z-50 mt-3 flex max-h-[70vh] w-[min(23rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-green-100 bg-white text-gray-800 shadow-2xl"
        >
          <div className="flex items-center justify-between gap-3 border-b border-green-100 bg-green-50 p-4">
            <h2 className="font-bold text-green-950">Notifications</h2>
            <button
              type="button"
              onClick={markAllRead}
              disabled={unreadCount === 0 || markingRead}
              className="text-sm font-semibold text-green-800 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
            >
              {markingRead ? "Updating..." : "Mark all read"}
            </button>
          </div>

          <div className="overflow-y-auto p-4">
            {error && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            {loading && notifications.length === 0 && <p className="text-sm text-gray-500">Loading notifications...</p>}
            {!loading && !error && notifications.length === 0 && (
              <p className="text-sm text-gray-500">No notifications yet.</p>
            )}
            {notifications.length > 0 && (
              <ul className="space-y-2">
                {notifications.map((notification) => (
                  <li
                    key={notification.id}
                    className={`rounded-lg p-3 text-sm ${
                      notification.is_read ? "bg-gray-50" : "bg-green-50"
                    }`}
                  >
                    {notification.title && <p className="font-semibold text-green-950">{notification.title}</p>}
                    <p className={notification.title ? "mt-1" : undefined}>{notification.message}</p>
                    <time className="mt-1 block text-xs text-gray-500">
                      {new Date(notification.created_at).toLocaleString()}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

export default NotificationMenu;
