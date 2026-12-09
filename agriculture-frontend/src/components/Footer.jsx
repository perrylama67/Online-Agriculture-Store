import { Link } from "react-router";
import { FaFacebook, FaInstagram } from "react-icons/fa";
import { useRoleNavigation } from "../hooks/useRoleNavigation.js";

function Footer() {
  const { navigation } = useRoleNavigation();

  return (
    <footer className="bg-green-950 text-white">
      {/* Main Footer */}
      <div className="max-w-7xl mx-auto px-6 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Store Information */}
          <div>
            <h2 className="text-3xl font-bold text-green-400 mb-4">
             Online Agriculture Store
            </h2>

            <p className="text-gray-300 leading-7">
              Your trusted online agriculture store. We provide quality
              agricultural products, seeds, fertilizers and farming tools to
              support farmers and agriculture.
            </p>

            <div className="flex gap-5 mt-5">
              {/* Facebook */}
              <a
                href="https://www.facebook.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-2xl hover:text-green-400 transition duration-300"
              >
                <FaFacebook />
              </a>

              {/* Instagram */}
              <a
                href="https://www.instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-2xl hover:text-green-400 transition duration-300"
              >
                <FaInstagram />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-xl font-semibold mb-5 text-green-400">
              Quick Links
            </h3>

            <ul className="space-y-3 text-gray-300">
              <li>
                <Link to={navigation.home} className="hover:text-green-400">
                  Home
                </Link>
              </li>
              <li>
                <Link to={navigation.products} className="hover:text-green-400">
                  Products
                </Link>
              </li>
              <li>
                <Link to={navigation.about} className="hover:text-green-400">
                  About Us
                </Link>
              </li>
              <li>
                <Link to={navigation.contact} className="hover:text-green-400">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link to={navigation.cart} className="hover:text-green-400">
                  Shopping Cart
                </Link>
              </li>
            </ul>
          </div>

          {/* Product Categories */}
          <div>
            <h3 className="text-xl font-semibold mb-5 text-green-400">
              Categories
            </h3>

            <ul className="space-y-3 text-gray-300">
              <li>Seeds</li>
              <li>Fertilizers</li>
              <li>Organic Products</li>
              <li>Farming Tools</li>
              <li>Pesticides</li>
              <li>Irrigation Equipment</li>
            </ul>
          </div>

          {/* Contact Information */}
          <div>
            <h3 className="text-xl font-semibold mb-5 text-green-400">
              Contact Us
            </h3>

            <ul className="space-y-4 text-gray-300">
              <li>
                <span className="text-green-400 font-semibold">Address:</span>
                <p>Kathmandu, Nepal</p>
              </li>

              <li>
                <span className="text-green-400 font-semibold">Phone:</span>
                <p>+977-9812345678</p>
              </li>

              <li>
                <span className="text-green-400 font-semibold">Email:</span>
                <p>onlineagriculturestore@gmail.com</p>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom Footer */}
      <div className="border-t border-green-800">
        <div className="max-w-7xl mx-auto px-6 py-5 flex flex-col sm:flex-row justify-between items-center gap-3">
          <p className="text-gray-400 text-sm text-center">
            © 2026 Online Agriculture Store . All Rights Reserved.
          </p>

          <p className="text-gray-400 text-sm">
            Growing Together, Growing Better 🌱
          </p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
