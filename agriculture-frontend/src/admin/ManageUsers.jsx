import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { apiRequest, getProfilePictureUrl } from "../api.js";

function isActive(user) {
  return Number(user.is_active) === 1;
}

function UserTable({ title, users, loading, searchActive, changingStatusId, onToggleStatus }) {
  const userType = title === "Manage Farmers" ? "farmers" : "customers";

  return (
    <section>
      <h2 className="mb-3 text-xl font-bold text-green-900">{title}</h2>
      <div className="overflow-x-auto rounded-lg bg-white shadow-sm">
        <table className="w-full min-w-[850px] border-collapse text-left">
          <thead className="bg-green-800 text-white">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Profile picture</th>
              <th className="p-3">Email</th>
              <th className="p-3">Phone</th>
              <th className="p-3">Role</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-b border-gray-200">
                <td className="p-3">{user.name}</td>
                <td className="p-3">
                  <img
                    src={getProfilePictureUrl(user.profile_picture)}
                    alt={`${user.name}'s profile picture`}
                    className="h-10 w-10 rounded-full object-cover"
                  />
                </td>
                <td className="p-3">{user.email}</td>
                <td className="p-3">{user.phone}</td>
                <td className="p-3">
                  {String(user.role).toLowerCase() === "user" ? "Customer" : user.role}
                </td>
                <td className="p-3">
                  <span className={`rounded-full px-2 py-1 text-xs font-semibold ${
                    isActive(user) ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                  }`}>
                    {isActive(user) ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="p-3">
                  <div className="flex justify-end gap-2">
                    <Link
                      to={`/admin/users/${user.id}/edit`}
                      className="rounded-lg bg-green-700 px-3 py-2 text-sm font-semibold text-white hover:bg-green-800"
                    >
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => onToggleStatus(user)}
                      disabled={changingStatusId === user.id}
                      className={`rounded-lg px-3 py-2 text-sm font-semibold text-white disabled:opacity-50 ${
                        isActive(user)
                          ? "bg-red-700 hover:bg-red-800"
                          : "bg-green-700 hover:bg-green-800"
                      }`}
                    >
                      {changingStatusId === user.id
                        ? "Saving..."
                        : isActive(user) ? "Deactivate" : "Activate"}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {!loading && users.length === 0 && (
              <tr>
                <td className="p-3 text-gray-500" colSpan="7">
                  {searchActive
                    ? `No matching ${userType} found.`
                    : `No ${userType} found.`}
                </td>
              </tr>
            )}
            {loading && (
              <tr><td className="p-3 text-gray-500" colSpan="7">Loading users...</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ManageUsers() {
  const location = useLocation();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(location.state?.notice || "");
  const [changingStatusId, setChangingStatusId] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest("/api/admin/users")
      .then(({ users: loadedUsers }) => {
        if (active) setUsers(loadedUsers);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || "Unable to load users.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const toggleStatus = async (user) => {
    const nextStatus = !isActive(user);
    setChangingStatusId(user.id);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest(`/api/admin/users/${user.id}/status`, {
        method: "PATCH",
        body: { is_active: nextStatus }
      });
      setUsers((currentUsers) => currentUsers.map((currentUser) =>
        currentUser.id === result.user.id
          ? { ...currentUser, is_active: result.user.is_active }
          : currentUser
      ));
      setNotice(result.message);
    } catch (requestError) {
      setError(requestError.message || "Unable to change account status.");
    } finally {
      setChangingStatusId(null);
    }
  };

  const normalizedSearch = searchTerm.trim().toLowerCase();
  const matchingUsers = normalizedSearch
    ? users.filter((user) =>
        [user.id, user.name, user.email, user.phone]
          .some((value) => String(value ?? "").toLowerCase().includes(normalizedSearch))
      )
    : users;
  const farmers = matchingUsers.filter(
    (user) => String(user.role).toUpperCase() === "FARMER"
  );
  const customers = matchingUsers.filter(
    (user) => ["CUSTOMER", "USER"].includes(String(user.role).toUpperCase())
  );

  return (
    <div className="p-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-green-800">Manage Users</h1>
          <p className="mt-2">Here you can manage registered users.</p>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <label className="relative min-w-0 flex-1 sm:w-80 sm:flex-none">
            <span className="sr-only">Search users by ID, name, email, or phone number</span>
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
            >
              <circle cx="8.5" cy="8.5" r="5.5" strokeWidth="1.5" />
              <path d="m13 13 4 4" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search users by ID, name, email, or phone"
              className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-10 pr-3 text-sm outline-none focus:border-green-700"
            />
          </label>
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm("")}
              className="shrink-0 rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Clear
            </button>
          )}
        </div>
      </header>
      {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}
      {notice && <p role="status" className="mt-4 text-green-800">{notice}</p>}
      {!loading && !error && normalizedSearch && matchingUsers.length === 0 && (
        <p role="status" className="mt-4 text-gray-600">No matching users found.</p>
      )}

      <div className="mt-6 space-y-8">
        <UserTable
          title="Manage Farmers"
          users={farmers}
          loading={loading}
          searchActive={Boolean(normalizedSearch)}
          changingStatusId={changingStatusId}
          onToggleStatus={toggleStatus}
        />
        <UserTable
          title="Manage Customers"
          users={customers}
          loading={loading}
          searchActive={Boolean(normalizedSearch)}
          changingStatusId={changingStatusId}
          onToggleStatus={toggleStatus}
        />
      </div>
    </div>
  );
}

export default ManageUsers;
