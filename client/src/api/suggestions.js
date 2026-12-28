import axios from "axios";
import { API_BASE } from "../config.js";

const api = axios.create({ baseURL: `${API_BASE}/suggestions`, withCredentials: true });

export const SUGGESTION_TYPES = { feature: "New feature", change: "Change or update", problem: "Problem", other: "Other" };

export const sendSuggestion = (type, message) => api.post("/", { type, message }).then((r) => r.data);
export const fetchMySuggestions = () => api.get("/mine").then((r) => r.data);
export const fetchSuggestions = (params) => api.get("/", { params }).then((r) => r.data);
export const setSuggestionStatus = (id, status) => api.patch(`/${id}`, { status }).then((r) => r.data);
