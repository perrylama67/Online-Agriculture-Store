
import { useState } from "react";
import { apiRequest } from "../api.js";
import { useSiteHeroImage } from "../hooks/useSiteHeroImage.js";
import hero from '../assets/ContactHero.png';
function Contact() {
  const { image: heroImage } = useSiteHeroImage("contact", hero);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    subject: "",
    message: "",
  });

  const [errors, setErrors] = useState({});
  const [success, setSuccess] = useState("");
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Handle input changes
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData({
      ...formData,
      [name]: value,
    });
  };

  // Validate form
  const validateForm = () => {
    let newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = "Name is required";
    }

    if (!formData.email.trim()) {
      newErrors.email = "Email is required";
    } else if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)
    ) {
      newErrors.email = "Enter a valid email";
    }

   if (!formData.phone.trim()) {
  newErrors.phone = "Phone number is required";
} else if (!/^(98|97|96)[0-9]{8}$/.test(formData.phone.trim())) {
  newErrors.phone = "Enter a valid Nepali phone number";
}

    if (!formData.subject.trim()) {
      newErrors.subject = "Please enter a subject";
    }

    if (!formData.message.trim()) {
      newErrors.message = "Message is required";
    } else if (formData.message.trim().length < 10) {
      newErrors.message = "Message must be at least 10 characters";
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    setSuccess("");
    setServerError("");

    if (validateForm()) {
      setSubmitting(true);
      try {
        const result = await apiRequest("/api/contact", {
          method: "POST",
          body: formData
        });
        setSuccess(result.message);
        setFormData({ name: "", email: "", phone: "", subject: "", message: "" });
        setErrors({});
      } catch (requestError) {
        setServerError(requestError.message || "Unable to submit your message.");
      } finally {
        setSubmitting(false);
      }
    } else {
      setSuccess("");
    }
  };

  return (
    <div>
      <section
  className="relative mb-2 w-full h-screen flex items-center justify-center bg-cover bg-center"
  style={{ backgroundImage: `url(${heroImage})` }}
>
  {/* Dark overlay */}
  <div className="absolute inset-0 bg-black/50"></div>

  {/* Hero content */}
  <div className="relative z-10 max-w-3xl px-6 text-center text-white">

    <h1 className="mb-6 text-4xl font-bold md:text-6xl">
      Contact Us
    </h1>

    <h3 className="mb-6 text-2xl font-bold md:text-3xl">
      Let's Connect!
    </h3>

    <p className="mb-8 text-lg leading-relaxed md:text-xl">
      Have questions about our products, orders, or farming services?
      We're always happy to help. Get in touch with us!
    </p>

  </div>
</section>
           {/* Form */}
            <section>
               <div className="grid grid-col-1 gap-2 px-32 py-4">
                <h1 className="mt-4 mb-2 text-center text-2xl font-bold ">Contact us </h1>
                <div className="mt-8 mb-6 px-16 border border-gray-900 rounded-lg bg-white">
             <form onSubmit={handleSubmit}>

            {/* Name */}
            <div className="mb-4 mt-8">
              <label className="block text-gray-700 font-medium mb-2">
                Full Name
              </label>

              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Enter your full name"
                className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-green-600"
              />

              {errors.name && (
                <p className="text-red-500 text-sm mt-1">
                  {errors.name}
                </p>
              )}
            </div>

            {/* Email */}
            <div className="mb-4">
              <label className="block text-gray-700 font-medium mb-2">
                Email Address
              </label>

              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="Enter your email"
                className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-green-600"
              />

              {errors.email && (
                <p className="text-red-500 text-sm mt-1">
                  {errors.email}
                </p>
              )}
            </div>

            {/* Phone */}
            <div className="mb-4">
              <label className="block text-gray-700 font-medium mb-2">
                Phone Number
              </label>

              <input
                type="tel"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                placeholder="Enter your phone number"
                className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-green-600"
              />

              {errors.phone && (
                <p className="text-red-500 text-sm mt-1">
                  {errors.phone}
                </p>
              )}
            </div>

            {/* Subject */}
            <div className="mb-4">
              <label className="block text-gray-700 font-medium mb-2">
                Subject
              </label>

              <input
                type="text"
                name="subject"
                value={formData.subject}
                onChange={handleChange}
                placeholder="Enter subject"
                className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-green-600"
              />

              {errors.subject && (
                <p className="text-red-500 text-sm mt-1">
                  {errors.subject}
                </p>
              )}
            </div>

            {/* Message */}
            <div className="mb-6">
              <label className="block text-gray-700 font-medium mb-2">
                Your Message
              </label>

              <textarea
                name="message"
                value={formData.message}
                onChange={handleChange}
                placeholder="Write your message here..."
                rows="5"
                className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none resize-none focus:ring-2 focus:ring-green-600"
              />

              {errors.message && (
                <p className="text-red-500 text-sm mt-1">
                  {errors.message}
                </p>
              )}
            </div>

            {/* Success Message */}
            {success && (
              <p role="status" className="text-green-700 bg-green-100 p-3 rounded-lg mb-4">
                {success}
              </p>
            )}

            {serverError && (
              <p role="alert" className="mb-4 rounded-lg bg-red-100 p-3 text-red-800">
                {serverError}
              </p>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={submitting}
              className="mx-auto block w-50 bg-green-700 hover:bg-green-800 mb-6 text-white font-semibold py-3 rounded-lg transition duration-300 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Sending..." : "Send Message"}
            </button>

          </form>
          </div>
          </div>
            </section>



    </div>

    
  );
}

export default Contact;

