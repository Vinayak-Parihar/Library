import { createApi } from "./http.js";
import { API_BASE } from "../config.js";

const api = createApi({ baseURL: `${API_BASE}/library` });

export const errorMessage = (error, fallback = "Something went wrong") =>
  error.response?.data?.message || fallback;

// Sent on the window after a check-in or check-out, so an open page can reload
export const LIBRARY_SCANNED = "library:scanned";
// Browsers give the camera only to https:// pages (and localhost)
export const canUseCamera = () => window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;

export const scanLibrary = (token) => api.post("/scan", { token }).then((r) => r.data);
export const fetchMyLibrary = () => api.get("/me").then((r) => r.data);
export const fetchVisits = (date) => api.get("/visits", { params: { date } }).then((r) => r.data);
export const checkoutVisit = (id) => api.post(`/visits/${id}/checkout`).then((r) => r.data);
export const fetchQrToken = () => api.get("/qr").then((r) => r.data);
export const rotateQrToken = () => api.post("/qr/rotate").then((r) => r.data);
export const closeLibrary = () => api.post("/close").then((r) => r.data);
export const reopenLibrary = () => api.delete("/close").then((r) => r.data);
export const updateHours = (schedule) => api.put("/hours", { schedule }).then((r) => r.data);
export const fetchHolidays = () => api.get("/holidays").then((r) => r.data);
export const addHoliday = (date, reason) => api.post("/holidays", { date, reason }).then((r) => r.data);
export const deleteHoliday = (id) => api.delete(`/holidays/${id}`).then((r) => r.data);

// The door QR encodes a link to /scan?t=<token>. Accepts that link or a bare token.
export const tokenFromQr = (text) => {
  try {
    const url = new URL(text);
    return url.searchParams.get("t");
  } catch {
    return /^[A-Za-z0-9_-]{20,}$/.test(text) ? text : null;
  }
};

export const scanUrl = (token) => `${window.location.origin}/scan?t=${encodeURIComponent(token)}`;

// Display helpers (times shown in India Standard Time)
const IST = "Asia/Kolkata";
export const formatTime = (iso) =>
  iso
    ? new Date(iso).toLocaleTimeString("en-US", { timeZone: IST, hour: "numeric", minute: "2-digit", hour12: true })
    : "—";
// Opening hours come as "HH:MM" (24h): "17:00" -> "5:00 PM"
export const to12h = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
export const hoursText = (hours, sep = " – ") => `${to12h(hours.open)}${sep}${to12h(hours.close)}`;
// One line on whether the library is open, from the status the server sends
export const libraryText = (status) => {
  if (status.holiday) return `Library closed today: ${status.holiday.reason}`;
  if (status.closedEarly) return `Library closed early today, at ${to12h(status.closedEarly)}`;
  if (!status.hours) return "Library closed today";
  return `Library ${status.open ? "open" : "closed"} now · today ${hoursText(status.hours)}`;
};
export const formatDate = (dateStr) =>
  new Date(`${dateStr}T00:00:00Z`).toLocaleDateString("en-IN", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export const formatDuration = (from, to) => {
  const end = to ? new Date(to) : new Date();
  const mins = Math.max(0, Math.round((end - new Date(from)) / 60000));
  const h = Math.floor(mins / 60);
  return h ? `${h}h ${mins % 60}m` : `${mins}m`;
};
export const todayIST = () =>
  new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
export const todayWeekday = () => new Date(`${todayIST()}T00:00:00Z`).getUTCDay(); // 0 = Sunday

export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const WEEK = [1, 2, 3, 4, 5, 6, 0]; // Monday first
// Neighbouring days with the same hours together; `text` is null for closed days
export const groupHours = (schedule) =>
  WEEK.reduce((groups, day) => {
    const text = schedule[day] ? hoursText(schedule[day]) : null;
    const last = groups[groups.length - 1];
    if (last && last.text === text) last.to = day;
    else groups.push({ from: day, to: day, text });
    return groups;
  }, []);
export const dayRange = ({ from, to }, short = false) => {
  const name = (day) => (short ? DAY_NAMES[day].slice(0, 3) : DAY_NAMES[day]);
  return from === to ? name(from) : `${name(from)} to ${name(to)}`;
};
// "Closed on Sundays and holidays"
export const closedText = (schedule) => {
  const names = [...WEEK.filter((day) => !schedule[day]).map((day) => `${DAY_NAMES[day]}s`), "holidays"];
  const last = names.pop();
  return names.length ? `Closed on ${names.join(", ")} and ${last}` : `Closed on ${last}`;
};

// Public: opening hours and upcoming holidays, no login needed (landing page)
export const fetchPublicStatus = () => api.get("/status").then((r) => r.data);
