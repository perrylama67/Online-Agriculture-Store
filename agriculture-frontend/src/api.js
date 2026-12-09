const configuredApiUrl = import.meta.env.VITE_API_URL || "http://localhost:5000";

export const API_BASE_URL = configuredApiUrl.replace(/\/+$/, "");

export async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers || {});
  const token = localStorage.getItem("token");
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let body = options.body;
  if (body && !(body instanceof FormData) && typeof body !== "string") {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(body);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    body
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || "The request could not be completed.");
  }
  return data;
}

export function getProfilePictureUrl(profilePicture) {
  if (!profilePicture) {
    return "/default-avatar.svg";
  }

  if (/^(https?:|blob:)/i.test(profilePicture)) {
    return profilePicture;
  }

  return `${API_BASE_URL}${profilePicture.startsWith("/") ? "" : "/"}${profilePicture}`;
}

export function getProductImageUrl(image) {
  if (!image) {
    return "";
  }
  if (/^(https?:|blob:)/i.test(image)) {
    return image;
  }
  return `${API_BASE_URL}${image.startsWith("/") ? "" : "/"}${image}`;
}

export function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

export function clearAuthentication() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  window.dispatchEvent(new Event("auth-change"));
}
