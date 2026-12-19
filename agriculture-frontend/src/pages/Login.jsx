
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { API_BASE_URL } from "../api.js";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const registrationSuccess = location.state?.registrationSuccess;

  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });

  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loading, setLoading] = useState(false);

  // Handle Input Changes
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData({
      ...formData,
      [name]: value,
    });

    setErrors({
      ...errors,
      [name]: '',
    });
  };

  // Validate Form
  const validateForm = () => {
    const newErrors = {};

    // Email Validation
    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)
    ) {
      newErrors.email = 'Please enter a valid email address';
    }

    // Password Validation
    if (!formData.password) {
      newErrors.password = 'Password is required';
    } else if (formData.password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters';
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoginError('');

    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/api/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Login failed.");
      }

      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      window.dispatchEvent(new Event("auth-change"));

      const role = String(data.user.role).toLowerCase();
      if (role === "admin") {
        navigate("/admin");
      } else if (role === "farmer") {
        navigate("/farmer");
      } else {
        navigate("/customer");
      }
    } catch (error) {
      console.error("Login error:", error);
      setLoginError(
        error.message === "Failed to fetch"
          ? "Unable to connect to the server. Please try again."
          : error.message
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-linear-to-br from-green-50 to-green-100 flex items-center justify-center px-4 py-10">

      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8">

        {/* Heading */}
        <div className="text-center mb-8">

          <h1 className="text-3xl font-bold text-green-800">
            Welcome Back!
          </h1>

          <p className="text-gray-500 mt-2">
            Login to your Online Agriculture Store account
          </p>

        </div>

        <form onSubmit={handleSubmit} noValidate>

          {registrationSuccess && (
            <p
              role="status"
              className="mb-5 rounded-lg border border-green-300 bg-green-100 p-3 text-center text-green-800"
            >
              {registrationSuccess}
            </p>
          )}

          {/* Email */}
          <div className="mb-5">

            <label className="block text-gray-700 font-semibold mb-2">
              Email Address
            </label>

            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="Enter your email"
              className={`w-full border rounded-lg px-4 py-3 outline-none focus:ring-2 ${
                errors.email
                  ? 'border-red-500 focus:ring-red-200'
                  : 'border-gray-300 focus:border-green-600 focus:ring-green-100'
              }`}
            />

            {errors.email && (
              <p className="text-red-500 text-sm mt-1">
                {errors.email}
              </p>
            )}

          </div>

          {/* Password */}
          <div className="mb-5">

            <label className="block text-gray-700 font-semibold mb-2">
              Password
            </label>

            <div className="relative">

              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Enter your password"
                className={`w-full border rounded-lg px-4 py-3 pr-20 outline-none focus:ring-2 ${
                  errors.password
                    ? 'border-red-500 focus:ring-red-200'
                    : 'border-gray-300 focus:border-green-600 focus:ring-green-100'
                }`}
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-3 text-sm font-semibold text-green-700 hover:text-green-900"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>

            </div>

            {errors.password && (
              <p className="text-red-500 text-sm mt-1">
                {errors.password}
              </p>
            )}

          </div>

          {/* Login Button */}
          {loginError && (
            <p role="alert" className="mb-4 rounded-lg bg-red-100 p-3 text-center text-red-700">
              {loginError}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-green-700 text-white py-3 rounded-lg font-bold text-lg hover:bg-green-800 transition duration-300 shadow-md disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Login"}
          </button>

        </form>

        {/* Register Link */}
        <p className="text-center text-gray-600 mt-6">

          Don't have an account?{' '}

          <Link
            to="/register"
            className="text-green-700 font-bold hover:underline"
          >
            Register Now
          </Link>

        </p>

      </div>

    </div>
  );
}


export default Login;
