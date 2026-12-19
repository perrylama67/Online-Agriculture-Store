
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { API_BASE_URL } from "../api.js";
import NepalAddressFields from "../components/NepalAddressFields.jsx";
import ProfileAvatar from "../components/ProfileAvatar.jsx";

function Register() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    province: "",
    district: "",
    municipality: "",
    ward_number: "",
    age: "",
    password: "",
    confirmPassword: "",
    gender: "",
    role: "",
    terms: false,
  });

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);
  const [profilePicture, setProfilePicture] = useState(null);
  const [profilePicturePreview, setProfilePicturePreview] = useState("");
  const profilePictureInput = useRef(null);

  useEffect(() => {
    if (profilePicturePreview) {
      return () => URL.revokeObjectURL(profilePicturePreview);
    }
    return undefined;
  }, [profilePicturePreview]);

  // Handle input changes
  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));

    setErrors((prev) => ({
      ...prev,
      [name]: "",
    }));

    setServerError("");
  };

  const handleProfilePictureChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const supportedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!supportedTypes.includes(file.type)) {
      setProfilePicture(null);
      setProfilePicturePreview("");
      setErrors((previous) => ({
        ...previous,
        profilePicture: "Choose a JPG, PNG, or WEBP image.",
      }));
      event.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setProfilePicture(null);
      setProfilePicturePreview("");
      setErrors((previous) => ({
        ...previous,
        profilePicture: "Image must be 2 MB or smaller.",
      }));
      event.target.value = "";
      return;
    }

    setProfilePicture(file);
    setProfilePicturePreview(URL.createObjectURL(file));
    setErrors((previous) => ({ ...previous, profilePicture: "" }));
    setServerError("");
  };

  const removeProfilePicture = () => {
    setProfilePicture(null);
    setProfilePicturePreview("");
    setErrors((previous) => ({ ...previous, profilePicture: "" }));
    if (profilePictureInput.current) {
      profilePictureInput.current.value = "";
    }
  };

  // Validate form fields
  const validateForm = () => {
    const newErrors = {};

    // Name validation
    if (!formData.name.trim()) {
      newErrors.name = "Full name is required";
    } else if (!/^[a-zA-Z\s.'-]{2,60}$/.test(formData.name.trim())) {
      newErrors.name = "Enter a valid name";
    }

    // Email validation
    if (!formData.email.trim()) {
      newErrors.email = "Email is required";
    } else if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())
    ) {
      newErrors.email = "Enter a valid email address";
    }

    // Phone validation
    const phone = formData.phone.replace(/[\s-]/g, "");

    if (!phone) {
      newErrors.phone = "Phone number is required";
    } else if (!/^(?:\+977)?9\d{9}$/.test(phone)) {
      newErrors.phone = "Enter a valid 10-digit Nepal mobile number";
    }

    if (!formData.province) {
      newErrors.province = "Please select a province";
    }
    if (!formData.district) {
      newErrors.district = "Please select a district";
    }
    if (!formData.municipality) {
      newErrors.municipality = "Please select a municipality";
    }
    if (!formData.ward_number) {
      newErrors.ward_number = "Please select a ward number";
    }

    // Age validation
    if (!formData.age) {
      newErrors.age = "Age is required";
    } else if (
      Number(formData.age) < 13 ||
      Number(formData.age) > 120
    ) {
      newErrors.age = "Age must be between 13 and 120";
    }

    // Password validation
    if (!formData.password) {
      newErrors.password = "Password is required";
    } else if (formData.password.length < 8) {
      newErrors.password = "Password must be at least 8 characters";
    } else if (
      !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(
        formData.password
      )
    ) {
      newErrors.password =
        "Include uppercase, lowercase, number and special character";
    }

    // Confirm password validation
    if (!formData.confirmPassword) {
      newErrors.confirmPassword = "Please confirm your password";
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = "Passwords do not match";
    }

    // Gender validation
    if (!formData.gender) {
      newErrors.gender = "Please select your gender";
    }

    if (!formData.role) {
      newErrors.role = "Please select your role";
    }

    // Terms validation
    if (!formData.terms) {
      newErrors.terms = "You must accept the terms and conditions";
    }

    if (errors.profilePicture) {
      newErrors.profilePicture = errors.profilePicture;
    }

    return newErrors;
  };

  // Submit registration form to backend
  const handleSubmit = async (e) => {
    e.preventDefault();

    setServerError("");

    const validationErrors = validateForm();
    setErrors(validationErrors);

    // Stop submission if validation fails
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    try {
      setLoading(true);

      const requestBody = new FormData();
      requestBody.append("name", formData.name.trim());
      requestBody.append("email", formData.email.trim().toLowerCase());
      requestBody.append("phone", formData.phone.replace(/[\s-]/g, ""));
      requestBody.append("province", formData.province);
      requestBody.append("district", formData.district);
      requestBody.append("municipality", formData.municipality);
      requestBody.append("ward_number", formData.ward_number);
      requestBody.append("age", String(Number(formData.age)));
      requestBody.append("password", formData.password);
      requestBody.append("confirmPassword", formData.confirmPassword);
      requestBody.append("gender", formData.gender);
      requestBody.append("role", formData.role);
      requestBody.append("terms", String(formData.terms));
      if (profilePicture) {
        requestBody.append("profilePicture", profilePicture);
      }

      const response = await fetch(`${API_BASE_URL}/api/register`, {
        method: "POST",
        body: requestBody,
      });

      const data = await response.json().catch(() => ({}));

      // Check backend response
      if (!response.ok) {
        throw new Error(
          data.message || "Registration failed. Please try again."
        );
      }

      navigate("/login", {
        state: {
          registrationSuccess:
            data.message || "Registration completed successfully. Please log in.",
        },
      });
    } catch (error) {
      setServerError(
        error.message === "Failed to fetch"
          ? "Cannot connect to the backend. Please check whether your server is running."
          : error.message
      );
    } finally {
      setLoading(false);
    }
  };

  const inputStyle =
    "w-full rounded-lg border border-gray-300 px-4 py-3 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100";

  const labelStyle = "mb-2 block font-semibold text-gray-700";

  const errorStyle = "mt-1 text-sm text-red-600";

  return (
    <div className="min-h-screen bg-green-50 px-4 py-10">
      <div className="mx-auto max-w-3xl rounded-2xl bg-white p-6 shadow-xl sm:p-10">

        {/* Heading */}
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-green-800">
            Create Your Account
          </h1>

          <p className="mt-2 text-gray-500">
            Join our Online Agriculture Store
          </p>
          <p className="mt-2 text-sm text-gray-500">
            Choose whether you are registering as a Customer or Farmer.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate>

          {/* Profile Picture */}
          <div className="mb-7 rounded-2xl border border-green-100 bg-green-50 p-5 sm:flex sm:items-center sm:gap-6">
            <ProfileAvatar
              src={profilePicturePreview}
              alt="Profile picture preview"
              className="mx-auto h-24 w-24 border-4 border-white shadow sm:mx-0"
            />
            <div className="mt-4 min-w-0 flex-1 text-center sm:mt-0 sm:text-left">
              <p className="font-semibold text-green-900">Profile Picture</p>
              <p className="mt-1 text-sm text-gray-600">
                Optional. JPG, PNG, or WEBP, up to 2 MB.
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-3 sm:justify-start">
                <label className="cursor-pointer rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-green-800">
                  {profilePicture ? "Change image" : "Choose image"}
                  <input
                    ref={profilePictureInput}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleProfilePictureChange}
                    className="sr-only"
                    aria-label="Choose a profile picture"
                  />
                </label>
                {(profilePicture || errors.profilePicture) && (
                  <button
                    type="button"
                    onClick={removeProfilePicture}
                    className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-100"
                  >
                    {profilePicture ? "Remove" : "Clear error"}
                  </button>
                )}
              </div>
              {errors.profilePicture && (
                <p role="alert" className={`${errorStyle} text-left`}>
                  {errors.profilePicture}
                </p>
              )}
            </div>
          </div>

          {/* Name */}
          <div className="mb-5">
            <label className={labelStyle}>
              Full Name *
            </label>

            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="Enter your full name"
              className={inputStyle}
            />

            {errors.name && (
              <p className={errorStyle}>{errors.name}</p>
            )}
          </div>

          {/* Email and Phone */}
          <div className="mb-5 grid grid-cols-1 gap-5 md:grid-cols-2">

            <div>
              <label className={labelStyle}>
                Email Address *
              </label>

              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="example@gmail.com"
                className={inputStyle}
              />

              {errors.email && (
                <p className={errorStyle}>{errors.email}</p>
              )}
            </div>

            <div>
              <label className={labelStyle}>
                Phone Number *
              </label>

              <input
                type="tel"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                placeholder="98XXXXXXXX"
                className={inputStyle}
              />

              {errors.phone && (
                <p className={errorStyle}>{errors.phone}</p>
              )}
            </div>
          </div>

          <div className="mb-5">
            <NepalAddressFields
              idPrefix="registration-address"
              value={formData}
              onChange={(addressFields) => {
                setFormData((previous) => ({ ...previous, ...addressFields }));
                setServerError("");
                setErrors((previous) => ({
                  ...previous,
                  province: "",
                  district: "",
                  municipality: "",
                  ward_number: "",
                }));
              }}
              errors={errors}
            />
          </div>

          {/* Age and Gender */}
          <div className="mb-5 grid grid-cols-1 gap-5 md:grid-cols-2">

            <div>
              <label className={labelStyle}>
                Age *
              </label>

              <input
                type="number"
                name="age"
                value={formData.age}
                onChange={handleChange}
                placeholder="Enter your age"
                min="13"
                max="120"
                className={inputStyle}
              />

              {errors.age && (
                <p className={errorStyle}>{errors.age}</p>
              )}
            </div>

            <div>
              <label className={labelStyle}>
                Gender *
              </label>

              <select
                name="gender"
                value={formData.gender}
                onChange={handleChange}
                className={inputStyle}
              >
                <option value="">Select Gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
  
              </select>

              {errors.gender && (
                <p className={errorStyle}>{errors.gender}</p>
              )}
            </div>
          </div>

          {/* Role */}
          <div className="mb-5">
            <label className={labelStyle}>
              Register As *
            </label>

            <select
              name="role"
              value={formData.role}
              onChange={handleChange}
              className={inputStyle}
            >
              <option value="">Select Your Role</option>
              <option value="FARMER">Farmer</option>
              <option value="CUSTOMER">Customer</option>
            </select>

            {errors.role && (
              <p className={errorStyle}>{errors.role}</p>
            )}

            <p className="mt-2 text-sm text-gray-500">
              Choose Farmer to sell agricultural products, or Customer to purchase them.
            </p>
          </div>

          {/* Password */}
          <div className="mb-5">
            <label className={labelStyle}>
              Password *
            </label>

            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="Create a strong password"
              className={inputStyle}
            />

            <p className="mt-2 text-xs text-gray-500">
              Minimum 8 characters with uppercase, lowercase,
              number and special character.
            </p>

            {errors.password && (
              <p className={errorStyle}>{errors.password}</p>
            )}
          </div>

          {/* Confirm Password */}
          <div className="mb-5">
            <label className={labelStyle}>
              Confirm Password *
            </label>

            <input
              type="password"
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleChange}
              placeholder="Enter your password again"
              className={inputStyle}
            />

            {errors.confirmPassword && (
              <p className={errorStyle}>
                {errors.confirmPassword}
              </p>
            )}
          </div>

          {/* Terms and Conditions */}
          <div className="mb-6">
            <label className="flex cursor-pointer items-start gap-3 text-sm text-gray-600">
              <input
                type="checkbox"
                name="terms"
                checked={formData.terms}
                onChange={handleChange}
                className="mt-1 h-4 w-4 accent-green-700"
              />

              <span>
                I agree to the Terms and Conditions and Privacy
                Policy.
              </span>
            </label>

            {errors.terms && (
              <p className={errorStyle}>{errors.terms}</p>
            )}
          </div>

          {/* Backend Error Message */}
          {serverError && (
            <div className="mb-5 rounded-lg border border-red-300 bg-red-100 p-4 text-center text-red-800">
              {serverError}
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-green-700 py-3 font-bold text-white transition duration-300 hover:bg-green-800 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Creating Account..." : "Create Account"}
          </button>

          {/* Login Link */}
          <p className="mt-6 text-center text-gray-600">
            Already have an account?{" "}
            <a
              href="/login"
              className="font-semibold text-green-700 hover:underline"
            >
              Login Here
            </a>
          </p>

        </form>
      </div>
    </div>
  );
}

export default Register;
