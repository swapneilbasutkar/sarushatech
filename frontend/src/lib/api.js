import axios from "axios";

export const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const api = axios.create({ baseURL: API, timeout: 20000 });

export const errorText = (e, fallback = "Something went wrong. Please call +91 93910 75707.") =>
  e?.response?.data?.detail && typeof e.response.data.detail === "string" ? e.response.data.detail : fallback;

export const modelSlug = (m) => `${m?.brand || ""} ${m?.name || ""}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const mediaUrl = (path) => (path ? `${API}/media/${path}` : "");

export const scrollToId = (id) => {
  const el = document.getElementById(id);
  if (!el) return;
  const offset = window.innerWidth < 1024 && document.querySelector("[data-testid=products-mobile-category-menu]") ? 140 : 88;
  if (window.__lenis) {
    window.__lenis.resize();
    window.__lenis.scrollTo(el, { offset: -offset });
  }
  else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - offset, behavior: "smooth" });
};
