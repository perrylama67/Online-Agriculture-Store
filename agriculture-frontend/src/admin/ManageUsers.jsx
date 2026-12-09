import { useEffect, useState } from "react";
import { API_BASE_URL } from "../api.js";

function ManageUsers() {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadUsers = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/admin/users`, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        });
        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(data.message || "Unable to load users.");
        }

        setUsers(data.users);
      } catch (requestError) {
        console.error("Admin users error:", requestError);
        setError(requestError.message || "Unable to load users.");
      }
    };

    loadUsers();
  }, []);

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold text-green-800">
        Manage Users
      </h1>

      <p className="mt-2">Here you can manage registered users.</p>
      {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}

      <div className="mt-6 overflow-x-auto rounded-lg bg-white shadow-sm">
        <table className="w-full border-collapse text-left">
          <thead className="bg-green-800 text-white">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Email</th>
              <th className="p-3">Phone</th>
              <th className="p-3">Role</th>
              <th className="p-3">Registered</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-b border-gray-200">
                <td className="p-3">{user.name}</td>
                <td className="p-3">{user.email}</td>
                <td className="p-3">{user.phone}</td>
                <td className="p-3">{user.role}</td>
                <td className="p-3">
                  {user.created_at ? new Date(user.created_at).toLocaleDateString() : "—"}
                </td>
              </tr>
            ))}
            {users.length === 0 && !error && (
              <tr><td className="p-3 text-gray-500" colSpan="5">No users found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default ManageUsers;