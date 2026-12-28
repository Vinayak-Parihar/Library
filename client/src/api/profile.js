// The signed-in person's own details (server: routes/authRoutes.js)
import axios from "axios";
import { API_BASE } from "../config.js";

const api = axios.create({ baseURL: `${API_BASE}/auth/me/profile`, withCredentials: true });
const data = (response) => response.data;

export const fetchMyProfile = () => api.get("").then(data);
// Students only: nothing changes until an Admin approves
export const requestProfileChange = (details) => api.post("/request", details).then(data);
