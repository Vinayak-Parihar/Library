// Admin-only student management calls (server: routes/userRouter.js)
import axios from "axios";
import { API_BASE } from "../config.js";

const api = axios.create({ baseURL: `${API_BASE}/users`, withCredentials: true });
const data = (response) => response.data;

export const createStudent = (student) => api.post("/", student).then(data);
export const fetchStudent = (id) => api.get(`/students/${id}`).then(data);
export const updateStudent = (id, student) => api.put(`/students/${id}`, student).then(data);
export const setStudentStatus = (id, isActive) => api.patch(`/students/${id}/status`, { isActive }).then(data);
export const resendInvite = (id) => api.post(`/students/${id}/invite`).then(data);
export const sendInvites = (ids) => api.post("/students/invite", { ids }).then(data);

export const previewImport = (file) => {
  const form = new FormData();
  form.append("file", file);
  return api.post("/students/import/preview", form).then(data);
};
export const commitImport = (id) => api.post(`/students/import/${id}/commit`).then(data);
export const fetchImports = () => api.get("/students/import").then(data);
export const fetchImport = (id) => api.get(`/students/import/${id}`).then(data);
export const fetchImportTemplate = () =>
  api.get("/students/import/template", { responseType: "blob" }).then(data);

// Changes students have asked for
// params: { status, page, limit, search }
export const fetchProfileRequests = (params) => api.get("/profile-requests", { params }).then(data);
export const fetchProfileRequestCounts = () => api.get("/profile-requests/counts").then(data);
export const approveProfileRequest = (id) => api.post(`/profile-requests/${id}/approve`).then(data);
export const rejectProfileRequest = (id, note) => api.post(`/profile-requests/${id}/reject`, { note }).then(data);
