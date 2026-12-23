// Base URL for all backend calls.
// Dev: "/api" (Vite proxies it to the local server, see vite.config.js).
// Production: set VITE_API_URL in .env.production (e.g. https://shelfsync-api.onrender.com/api).
export const API_BASE = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
