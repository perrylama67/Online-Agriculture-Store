import { useEffect, useState } from "react";
import { FiDollarSign, FiPackage, FiSearch } from "react-icons/fi";
import { apiRequest } from "../api.js";

const money = (amount) => `Rs. ${Number(amount || 0).toLocaleString("en-IN")}`;

const dateOptions = [
  { value: "today", label: "Today" },
  { value: "7days", label: "Last 7 Days" },
  { value: "month", label: "This Month" },
  { value: "all", label: "All Time" },
  { value: "custom", label: "Custom Date Range" }
];

function TransactionHistory({ showTitle = true }) {
  const [summary, setSummary] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dateRange, setDateRange] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("All");
  const [paymentStatus, setPaymentStatus] = useState("All");
  const [sort, setSort] = useState("newest");
  const [selected, setSelected] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const timeout = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const parameters = new URLSearchParams({
          dateRange,
          sort,
          search,
          paymentMethod,
          paymentStatus
        });
        if (dateRange === "custom") {
          parameters.set("from", from);
          parameters.set("to", to);
        }
        const result = await apiRequest(`/api/farmer/transactions?${parameters.toString()}`);
        if (!active) return;
        setSummary(result.summary);
        setTransactions(result.transactions);
      } catch (requestError) {
        if (active) setError(requestError.message || "Unable to load transaction history.");
      } finally {
        if (active) setLoading(false);
      }
    }, search ? 300 : 0);
    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [dateRange, from, to, search, paymentMethod, paymentStatus, sort]);

  const openDetails = async (transaction) => {
    setDetailLoading(true);
    setError("");
    try {
      const result = await apiRequest(`/api/farmer/transactions/${transaction.transactionItemId}`);
      setSelected(result.transaction);
    } catch (requestError) {
      setError(requestError.message || "Unable to load transaction details.");
    } finally {
      setDetailLoading(false);
    }
  };

  const formatDateTime = (value) => {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? "—"
      : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  };

  const soldToday = summary?.soldToday;
  const income = summary?.income;

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
      {showTitle && (
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-green-950">Transaction History</h2>
            <p className="mt-1 text-sm text-gray-600">Completed sales and income received.</p>
          </div>
        </div>
      )}

      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <article className="rounded-xl border border-green-100 bg-green-50 p-5">
          <div className="flex items-center gap-3">
            <span className="rounded-lg bg-green-700 p-2 text-white"><FiPackage aria-hidden="true" /></span>
            <h3 className="font-bold text-green-950">Sold Goods</h3>
          </div>
          {loading && !summary ? (
            <p className="mt-5 text-sm text-gray-500">Loading today's sales...</p>
          ) : (
            <>
              <p className="mt-4 text-3xl font-bold text-green-950">{soldToday?.completedOrders || 0}</p>
              <p className="text-sm text-gray-600">Completed orders today</p>
              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-green-200 pt-4">
                <div>
                  <p className="text-xs text-gray-600">Products sold today</p>
                  <p className="mt-1 text-lg font-bold">{soldToday?.productsSold || 0}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-600">Completed today</p>
                  <p className="mt-1 text-lg font-bold">{soldToday?.completedOrders || 0} orders</p>
                </div>
              </div>
              <div className="mt-3">
                <p className="text-xs font-semibold text-gray-600">Total quantity sold today</p>
                {soldToday?.quantitiesByUnit?.length ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {soldToday.quantitiesByUnit.map((item) => (
                      <span key={item.unit} className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-green-900">
                        {Number(item.quantity).toLocaleString("en-IN")} {item.unit}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 text-sm text-gray-500">No quantities sold today</p>
                )}
              </div>
            </>
          )}
        </article>

        <article className="rounded-xl border border-amber-100 bg-amber-50 p-5">
          <div className="flex items-center gap-3">
            <span className="rounded-lg bg-amber-500 p-2 text-white"><FiDollarSign aria-hidden="true" /></span>
            <h3 className="font-bold text-green-950">Income Made</h3>
          </div>
          {loading && !summary ? (
            <p className="mt-5 text-sm text-gray-500">Loading income...</p>
          ) : (
            <>
              <p className="mt-4 text-3xl font-bold text-green-950">{money(income?.totalIncome)}</p>
              <p className="text-sm text-gray-600">Total income earned</p>
              <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-amber-200 pt-4 sm:grid-cols-3">
                <div><dt className="text-xs text-gray-600">Today</dt><dd className="mt-1 font-bold">{money(income?.today)}</dd></div>
                <div><dt className="text-xs text-gray-600">This month</dt><dd className="mt-1 font-bold">{money(income?.thisMonth)}</dd></div>
                <div><dt className="text-xs text-gray-600">Lifetime</dt><dd className="mt-1 font-bold">{money(income?.lifetime)}</dd></div>
              </dl>
            </>
          )}
        </article>
      </div>

      <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-6">
        <label className="xl:col-span-1">
          <span className="sr-only">Date filter</span>
          <select value={dateRange} onChange={(event) => setDateRange(event.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm">
            {dateOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        {dateRange === "custom" && (
          <>
            <label><span className="sr-only">From date</span><input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" /></label>
            <label><span className="sr-only">To date</span><input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" /></label>
          </>
        )}
        <label className="relative md:col-span-1 xl:col-span-2">
          <FiSearch aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <span className="sr-only">Search transactions</span>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search transaction ID, order, or product..." className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm" />
        </label>
        <label>
          <span className="sr-only">Payment method</span>
          <select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
            {["All", "eSewa", "Khalti", "Cash at Pickup"].map((option) => <option key={option}>{option}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Payment status</span>
          <select value={paymentStatus} onChange={(event) => setPaymentStatus(event.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
            {["All", "Paid", "Pending", "Failed", "Refunded"].map((option) => <option key={option}>{option}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Sort transactions</span>
          <select value={sort} onChange={(event) => setSort(event.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
          </select>
        </label>
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-gray-500">Loading transactions...</p>
      ) : transactions.length === 0 ? (
        <p className="mt-6 rounded-lg bg-gray-50 py-10 text-center text-sm text-gray-600">
          No completed transactions yet. Your sales history will appear here once customers collect and pay for their orders.
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="border-b bg-gray-50 text-gray-600">
              <tr>
                <th className="px-3 py-3">Transaction ID</th>
                <th className="px-3 py-3">Date and Time</th>
                <th className="px-3 py-3">Order Number</th>
                <th className="px-3 py-3">Product Name</th>
                <th className="px-3 py-3">Quantity Sold</th>
                <th className="px-3 py-3">Price per Unit</th>
                <th className="px-3 py-3">Total Amount</th>
                <th className="px-3 py-3">Payment Method</th>
                <th className="px-3 py-3">Payment Status</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((transaction) => (
                <tr
                  key={transaction.transactionItemId}
                  onClick={() => openDetails(transaction)}
                  className="cursor-pointer border-b last:border-0 hover:bg-green-50"
                  tabIndex="0"
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") openDetails(transaction);
                  }}
                >
                  <td className="px-3 py-3 font-semibold text-green-800">{transaction.transactionId}</td>
                  <td className="px-3 py-3">{formatDateTime(transaction.completedAt)}</td>
                  <td className="px-3 py-3">#{transaction.orderId}</td>
                  <td className="px-3 py-3 font-semibold">{transaction.productName}</td>
                  <td className="px-3 py-3">{Number(transaction.quantity).toLocaleString("en-IN")} {transaction.unit}</td>
                  <td className="px-3 py-3">{money(transaction.pricePerUnit)}</td>
                  <td className="px-3 py-3 font-semibold">{money(transaction.totalAmount)}</td>
                  <td className="px-3 py-3">{transaction.paymentMethod}</td>
                  <td className="px-3 py-3">
                    <span className={`rounded-full px-2 py-1 text-xs font-semibold ${
                      transaction.paymentStatus === "Paid"
                        ? "bg-green-100 text-green-800"
                        : transaction.paymentStatus === "Refunded"
                          ? "bg-red-100 text-red-800"
                          : transaction.paymentStatus === "Failed"
                            ? "bg-red-100 text-red-800"
                            : "bg-amber-100 text-amber-800"
                    }`}>
                      {transaction.paymentStatus}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="transaction-details-title">
          <section className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <h2 id="transaction-details-title" className="text-xl font-bold text-green-950">Transaction Details</h2>
              <button type="button" onClick={() => setSelected(null)} className="rounded-lg border border-gray-300 px-3 py-1 font-semibold text-gray-700">Close</button>
            </div>
            {detailLoading ? (
              <p className="mt-5 text-sm text-gray-500">Loading details...</p>
            ) : (
              <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                <div><dt className="text-xs text-gray-500">Transaction ID</dt><dd className="mt-1 font-semibold">{selected.transactionId}</dd></div>
                <div><dt className="text-xs text-gray-500">Order number</dt><dd className="mt-1 font-semibold">#{selected.orderId}</dd></div>
                <div><dt className="text-xs text-gray-500">Product</dt><dd className="mt-1 font-semibold">{selected.productName}</dd></div>
                <div><dt className="text-xs text-gray-500">Quantity sold</dt><dd className="mt-1 font-semibold">{Number(selected.quantity).toLocaleString("en-IN")} {selected.unit}</dd></div>
                <div><dt className="text-xs text-gray-500">Historical unit price</dt><dd className="mt-1 font-semibold">{money(selected.pricePerUnit)}</dd></div>
                <div><dt className="text-xs text-gray-500">Total product sale</dt><dd className="mt-1 font-semibold">{money(selected.totalAmount)}</dd></div>
                <div><dt className="text-xs text-gray-500">Customer</dt><dd className="mt-1 font-semibold">{selected.customerName}</dd></div>
                <div><dt className="text-xs text-gray-500">Payment method</dt><dd className="mt-1 font-semibold">{selected.paymentMethod}</dd></div>
                <div><dt className="text-xs text-gray-500">Payment status</dt><dd className="mt-1 font-semibold">{selected.paymentStatus}</dd></div>
                <div><dt className="text-xs text-gray-500">Payment verification</dt><dd className="mt-1 font-semibold">{selected.transactionReference || "—"}</dd></div>
                <div><dt className="text-xs text-gray-500">Transaction date</dt><dd className="mt-1 font-semibold">{formatDateTime(selected.completedAt)}</dd></div>
                <div><dt className="text-xs text-gray-500">Order completion date</dt><dd className="mt-1 font-semibold">{formatDateTime(selected.completedAt)}</dd></div>
              </dl>
            )}
          </section>
        </div>
      )}
    </section>
  );
}

export default TransactionHistory;
