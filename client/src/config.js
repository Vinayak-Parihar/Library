// Base URL for all backend calls.
// Dev: "/api" (Vite proxies it to the local server, see vite.config.js).
// Production: client/.env.production sets "/api" because the Express server serves this app
// and the API from the same origin. Set a full URL only if the API runs on another host.
export const API_BASE = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
