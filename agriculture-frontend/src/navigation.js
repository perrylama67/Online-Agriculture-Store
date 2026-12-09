const publicNavigation = {
  home: "/",
  products: "/products",
  about: "/about",
  contact: "/contact",
  cart: "/cart",
};

const roleNavigation = {
  ADMIN: {
    home: "/admin#admin-home",
    products: "/admin/products#admin-content",
    about: "/admin/about#admin-content",
    contact: "/admin/contact#admin-content",
    cart: "/admin/cart#admin-content",
  },
  FARMER: {
    home: "/farmer#farmer-home",
    products: "/farmer/products#farmer-products",
    about: "/farmer/about",
    contact: "/farmer/contact",
    cart: "/farmer/cart#farmer-cart",
  },
  CUSTOMER: {
    home: "/customer#dashboard",
    products: "/customer#products",
    about: "/customer#about",
    contact: "/customer#contact",
    cart: "/customer#cart",
  },
  USER: {
    home: "/customer#dashboard",
    products: "/customer#products",
    about: "/customer#about",
    contact: "/customer#contact",
    cart: "/customer#cart",
  },
};

export function getRoleNavigation(role) {
  const normalizedRole = String(role || "").trim().toUpperCase();
  return roleNavigation[normalizedRole] || publicNavigation;
}
