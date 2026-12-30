// Starts the app on a throwaway database for the browser tests in client/tests.
// Needs MySQL/MariaDB. It DROPS and recreates the database UI_DB_NAME
// (default shelfsync_ui_test). Email, uploads and AI are switched off.
import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";

config({ path: fileURLToPath(new URL("../config/config.env", import.meta.url)), quiet: true });

const DB_NAME = process.env.UI_DB_NAME || "shelfsync_ui_test";
if (!/_test$/.test(DB_NAME)) throw new Error("UI_DB_NAME must end in _test: this script drops it");
const PORT = process.env.UI_PORT || "4200";

Object.assign(process.env, {
  NODE_ENV: "development",
  PORT,
  DB_NAME,
  DATABASE_URL: "",
  MYSQL_URL: "",
  FRONTEND_URL: `http://localhost:${PORT}`,
  APP_URL: "",
  SMTP_EMAIL: "", // emails are printed, never sent
  SMTP_PASSWORD: "",
  CLOUDINARY_CLIENT_NAME: "",
  CLOUDINARY_CLIENT_API: "",
  CLOUDINARY_CLIENT_SECRET: "",
  GROQ_API_KEY: "",
  JWT_SECRET: process.env.JWT_SECRET || "ui-tests-only-not-a-real-secret",
  JWT_EXPIRES: process.env.JWT_EXPIRES || "1d",
  COOKIE_EXPIRES: process.env.COOKIE_EXPIRES || "1",
  BOOTSTRAP_ADMIN_EMAIL: "admin@example.com",
  BOOTSTRAP_ADMIN_PASSWORD: "UiAdmin123",
  BOOTSTRAP_ADMIN_NAME: "Test Librarian",
});

const root = await mysql.createConnection({
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
});
await root.query(`DROP DATABASE IF EXISTS \`${DB_NAME}\``);
await root.query(`CREATE DATABASE \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
await root.end();

await import("../server.js");
