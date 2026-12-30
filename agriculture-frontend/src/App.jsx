
import { useEffect } from "react";
import { Link, Routes, Route, useLocation } from "react-router";

import Navbar from './components/Navbar';
import Footer from './components/Footer';
import AuthenticatedRoute from "./components/AuthenticatedRoute";
import PublicRoute from "./components/PublicRoute";

import Home from './pages/Home';
import Product from './pages/Product';
import ProductDetails from './pages/ProductDetails';
import About from './pages/About';
import Contact from './pages/Contact';
import Login from './pages/Login';
import Register from './pages/Register';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';

import AdminDashboard from './admin/AdminDashboard';
import AdminLayout from "./admin/AdminLayout";
import EditUser from "./admin/EditUser";
import ManageUsers from "./admin/ManageUsers";
import ManageProduct from "./admin/ManageProducts";
import ManageOrder from "./admin/ManageOrders";
import AdminRoute from "./admin/AdminRoute";
import ProfileUpdateRequests from "./admin/ProfileUpdateRequests";
import AdminCategories from "./admin/AdminCategories";
import AdminReports from "./admin/AdminReports";
import AdminBranding from "./admin/AdminBranding";
import AdminHeroImages from "./admin/AdminHeroImages";

import Customer from "./customer/Customer";
import CustomerPageLayout from "./customer/CustomerPageLayout";
import FarmerDashboard from "./farmer/FarmerDashboard";
import AddProduct from "./farmer/AddProduct"
import FarmerPageLayout from "./farmer/FarmerPageLayout";
import TransactionHistory from "./farmer/TransactionHistory.jsx";

const CUSTOMER_ROLES = ["CUSTOMER", "USER"];
const FARMER_ROLES = ["FARMER"];
function App() {
  const location = useLocation();
  const isDashboardRoute = /^\/(?:admin|farmer|customer)(?:\/|$)/.test(location.pathname);

  useEffect(() => {
    if (isDashboardRoute && !location.hash) {
      document.getElementById("dashboard-scroll-area")?.scrollTo(0, 0);
    }
  }, [isDashboardRoute, location.hash, location.pathname]);

  return (
    <div className={isDashboardRoute ? "dashboard-shell" : undefined}>
      <Navbar />

      <div
        id={isDashboardRoute ? "dashboard-scroll-area" : undefined}
        className={isDashboardRoute ? "dashboard-scroll-area" : undefined}
      >
        <Routes>
          <Route element={<PublicRoute />}>
            <Route path="/" element={<Home />} />
            <Route path="/products" element={<Product />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/checkout" element={<Checkout />} />
          </Route>
          <Route path="/product/:id" element={<ProductDetails />} />
          <Route path="/admin" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
          <Route path="/admin/users" element={<AdminRoute><AdminLayout><ManageUsers /></AdminLayout></AdminRoute>} />
          <Route path="/admin/users/:id/edit" element={<AdminRoute><AdminLayout><EditUser /></AdminLayout></AdminRoute>} />
          <Route path="/admin/products" element={<AdminRoute><AdminLayout><ManageProduct /></AdminLayout></AdminRoute>} />
          <Route path="/admin/orders" element={<AdminRoute><AdminLayout><ManageOrder /></AdminLayout></AdminRoute>} />
          <Route path="/admin/profile-update-requests" element={<AdminRoute><AdminLayout><ProfileUpdateRequests/></AdminLayout></AdminRoute>} />
          <Route path="/admin/categories" element={<AdminRoute><AdminLayout><AdminCategories /></AdminLayout></AdminRoute>} />
          <Route path="/admin/reports" element={<AdminRoute><AdminLayout><AdminReports /></AdminLayout></AdminRoute>} />
          <Route path="/admin/settings/branding" element={<AdminRoute><AdminLayout><AdminBranding /></AdminLayout></AdminRoute>} />
          <Route path="/admin/settings/hero-images" element={<AdminRoute><AdminLayout><AdminHeroImages /></AdminLayout></AdminRoute>} />
          <Route path="/admin/about" element={<AdminRoute><AdminLayout><About /></AdminLayout></AdminRoute>} />
          <Route path="/admin/contact" element={<AdminRoute><AdminLayout><Contact /></AdminLayout></AdminRoute>} />
          <Route path="/admin/cart" element={<AdminRoute><AdminLayout><Cart /></AdminLayout></AdminRoute>} />
          <Route path="/customer" element={<AuthenticatedRoute allowedRoles={CUSTOMER_ROLES}><Customer /></AuthenticatedRoute>} />
          <Route
            path="/customer/checkout"
            element={
              <AuthenticatedRoute allowedRoles={CUSTOMER_ROLES}>
                <CustomerPageLayout><Checkout /></CustomerPageLayout>
              </AuthenticatedRoute>
            }
          />
          <Route path="/farmer" element={<AuthenticatedRoute allowedRoles={FARMER_ROLES}><FarmerDashboard /></AuthenticatedRoute>} />
          <Route
            path="/farmer/transactions"
            element={
              <AuthenticatedRoute allowedRoles={FARMER_ROLES}>
                <FarmerPageLayout>
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-2xl font-bold text-green-950 sm:text-3xl">Transaction History</h1>
                    <Link
                      to="/farmer"
                      className="rounded-lg border border-green-700 bg-white px-4 py-2 font-semibold text-green-800 transition hover:bg-green-50"
                    >
                      Back to Dashboard
                    </Link>
                  </div>
                  <TransactionHistory showTitle={false} />
                </FarmerPageLayout>
              </AuthenticatedRoute>
            }
          />
          <Route path="/farmer/checkout" element={<AuthenticatedRoute allowedRoles={FARMER_ROLES}><FarmerPageLayout><Checkout /></FarmerPageLayout></AuthenticatedRoute>} />
          <Route path="/farmer/products" element={<AuthenticatedRoute allowedRoles={FARMER_ROLES}><FarmerDashboard /></AuthenticatedRoute>} />
          <Route path="/farmer/cart" element={<AuthenticatedRoute allowedRoles={FARMER_ROLES}><FarmerDashboard /></AuthenticatedRoute>} />
          <Route path="/farmer/about" element={<AuthenticatedRoute allowedRoles={FARMER_ROLES}><FarmerPageLayout><About /></FarmerPageLayout></AuthenticatedRoute>} />
          <Route path="/farmer/contact" element={<AuthenticatedRoute allowedRoles={FARMER_ROLES}><FarmerPageLayout><Contact /></FarmerPageLayout></AuthenticatedRoute>} />
          <Route path="/farmer/AddProduct" element={<AuthenticatedRoute allowedRoles={FARMER_ROLES}><FarmerPageLayout><AddProduct /></FarmerPageLayout></AuthenticatedRoute>} />
        </Routes>

        <Footer />
      </div>
    </div>
  );
}

export default App;
