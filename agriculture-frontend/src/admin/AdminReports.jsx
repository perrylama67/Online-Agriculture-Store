import { useEffect, useState } from "react";
import { apiRequest } from "../api.js";

function ReportSection({ title, children, empty }) {
  return (
    <section className="rounded-xl bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
      {empty ? (
        <p className="mt-4 text-sm text-gray-500">No records available.</p>
      ) : (
        <div className="mt-4">{children}</div>
      )}
    </section>
  );
}

function AdminReports() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/api/admin/reports")
      .then(setReport)
      .catch((requestError) => setError(requestError.message || "Unable to load reports."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <p className="p-8 text-center text-gray-500">Loading reports...</p>;
  }

  if (error) {
    return <p role="alert" className="m-8 rounded-lg bg-red-50 p-4 text-red-700">{error}</p>;
  }

  const products = report?.products || [];
  const orders = report?.orders || [];
  const payments = report?.payments || [];

  return (
    <main className="min-w-0 p-4 sm:p-8">
      <h1 className="text-2xl font-bold text-green-950 sm:text-3xl">Reports</h1>
      <p className="mt-2 text-gray-600">Summary of current registered users, products, orders, and payments.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <section className="rounded-xl bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">Registered Users</h2>
          <dl className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <dt className="text-sm text-gray-500">Customers</dt>
              <dd className="mt-1 text-2xl font-bold text-green-800">{report?.users?.customers ?? 0}</dd>
            </div>
            <div>
              <dt className="text-sm text-gray-500">Farmers</dt>
              <dd className="mt-1 text-2xl font-bold text-green-800">{report?.users?.farmers ?? 0}</dd>
            </div>
          </dl>
        </section>

        <ReportSection title="Products by approval status" empty={products.length === 0}>
          <ul className="space-y-2">
            {products.map((item) => (
              <li key={item.status} className="flex justify-between gap-4 text-sm">
                <span>{item.status}</span>
                <span className="font-semibold">{item.count}</span>
              </li>
            ))}
          </ul>
        </ReportSection>

        <ReportSection title="Orders by status" empty={orders.length === 0}>
          <ul className="space-y-2">
            {orders.map((item) => (
              <li key={item.status} className="flex justify-between gap-4 text-sm">
                <span>{item.status}</span>
                <span className="font-semibold">{item.count}</span>
              </li>
            ))}
          </ul>
        </ReportSection>

        <ReportSection title="Payments by status" empty={payments.length === 0}>
          <ul className="space-y-2">
            {payments.map((item) => (
              <li key={item.status} className="flex flex-wrap justify-between gap-2 text-sm">
                <span>{item.status} · {item.count} records</span>
                <span className="font-semibold">Rs. {Number(item.amount).toLocaleString("en-IN")}</span>
              </li>
            ))}
          </ul>
        </ReportSection>
      </div>
    </main>
  );
}

export default AdminReports;
