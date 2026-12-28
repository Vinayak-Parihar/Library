// Address of the website, used in emailed links. FRONTEND_URL may hold several
// comma-separated origins (for CORS), so links use APP_URL or the first one.
export const appUrl = () =>
  String(process.env.APP_URL || process.env.FRONTEND_URL || "http://localhost:5173")
    .split(",")[0]
    .trim()
    .replace(/\/+$/, "");
