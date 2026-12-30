// The signed-in person's own details (server: routes/authRoutes.js)
import { createApi } from "./http.js";
import { API_BASE } from "../config.js";

const api = createApi({ baseURL: `${API_BASE}/auth/me/profile` });
const data = (response) => response.data;

export const fetchMyProfile = () => api.get("").then(data);
// Students only: nothing changes until an Admin approves
export const requestProfileChange = (details) => api.post("/request", details).then(data);
