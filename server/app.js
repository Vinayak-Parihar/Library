import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import expressFileUpload from "express-fileupload";
import os from "os";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

import { connectDB } from "./database/db.js";
import { errorMiddleware } from "./middlewares/errorMiddleware.js";

import authRoutes from "./routes/authRoutes.js";
import bookRoutes from "./routes/bookRouter.js";
import borrowRouter from "./routes/borrowRouter.js";
import userRouter from "./routes/userRouter.js";
import aiRoutes from "./routes/aiRoutes.js";
import notificationRouter from "./routes/notificationRouter.js";
import categoryRouter from "./routes/categoryRouter.js";
import libraryRouter from "./routes/libraryRouter.js";
import suggestionRouter from "./routes/suggestionRouter.js";

import { notifyUsers } from "./services/notifyUsers.js";

export const app = express();

// Behind Hostinger's (or any) HTTPS proxy: trust X-Forwarded-* for protocol and client IP
app.set("trust proxy", 1);

// CORS - Multi-origin (supports Netlify, Vercel, and localhost)

// CORS - Allow production, Vercel previews, and localhost
const allowedOrigins = [
  "https://shelf-sync-1.vercel.app",
  "http://localhost:5173",
].filter(Boolean);

// Add the configured frontend URL from Render environment variables
// FRONTEND_URL may list several origins, comma-separated (e.g. https://pcmcs.in,https://www.pcmcs.in)
for (const url of (process.env.FRONTEND_URL || "").split(",")) {
  if (url.trim()) allowedOrigins.push(url.trim().replace(/\/$/, ""));
}

app.use(
  cors({
    origin: function (origin, callback) {
      // Allow requests without an Origin header
      if (!origin) return callback(null, true);

      // Allow explicitly configured origins
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      // Development only: phones on the same Wi-Fi open the Vite dev server by
      // its LAN address (e.g. http://192.168.1.5:5173) to test QR check-in
      const isLanDevOrigin =
        process.env.NODE_ENV === "development" &&
        /^http:\/\/(192\.168|10)\.\d{1,3}\.\d{1,3}(\.\d{1,3})?:5173$/.test(origin);

      if (isLanDevOrigin) {
        return callback(null, true);
      }

      // Allow Vercel preview deployments for this project
      const isVercelPreview =
        /^https:\/\/shelf-sync-[a-z0-9-]+-vandana-sharmas-projects-9f27d3e2\.vercel\.app$/.test(
          origin
        );

      if (isVercelPreview) {
        return callback(null, true);
      }

      console.error(`CORS blocked: ${origin}`);
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },

    credentials: true,

    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],

    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Request-Timestamp",
    ],

    preflightContinue: false,
    optionsSuccessStatus: 204,
  })
);



// const allowedOrigins = [
//   "https://shelf-sync-1.vercel.app",
//   "http://localhost:5173",
// ].filter(Boolean);

// // Also add FRONTEND_URL dynamically if set
// if (process.env.FRONTEND_URL) {
//   allowedOrigins.push(process.env.FRONTEND_URL);
// }

// app.use(
//   cors({
//     origin: function (origin, callback) {
//       if (!origin) return callback(null, true);
//       if (allowedOrigins.includes(origin)) return callback(null, true);
//       console.error(`CORS blocked: ${origin}`);
//       return callback(new Error(`CORS blocked for origin: ${origin}`));
//     },
//     credentials: true,
//     methods: ["GET", "POST", "PUT", "DELETE","OPTIONS"],
//     allowedHeaders: ["Content-Type", "Authorization", "X-Request-Timestamp"],
//     preflightContinue: false,      // ← cors handles OPTIONS itself
//     optionsSuccessStatus: 204,
//   })
// );

// // app.options("/(.*)",cors());

// // Middlewares
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));



// File Upload
app.use(
  expressFileUpload({
    useTempFiles: true,
    // System temp folder: always writable, and outside the deployed build folder
    tempFileDir: path.join(os.tmpdir(), "pcmcs-uploads"),
    limits: { fileSize: 10 * 1024 * 1024 },
    abortOnLimit: true,
    responseOnLimit: JSON.stringify({ success: false, message: "The file is too large (10 MB at most)" }),
  })
);

// Request Logger
app.use((req, res, next) => {
  console.log(`${req.method} request to ${req.url}`);
  next();
});

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/books", bookRoutes);
app.use("/api/borrow", borrowRouter);
app.use("/api/users", userRouter);
app.use("/api/ai", aiRoutes);
app.use("/api/notifications", notificationRouter);
app.use("/api/categories", categoryRouter);
app.use("/api/library", libraryRouter);
app.use("/api/suggestions", suggestionRouter);

notifyUsers();

// Production: serve the built React app (client/dist) from this same server, so the
// site and /api share one origin. Any non-API GET falls back to index.html for the router.
const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../client/dist");
if (fs.existsSync(path.join(clientDist, "index.html"))) {
  app.use(express.static(clientDist, { index: false, maxAge: "1h" }));
  app.use((req, res, next) => {
    if (req.method !== "GET" || req.path.startsWith("/api")) return next();
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

// Add BEFORE errorMiddleware
app.use((req, res) => {
  console.log("❌ Unmatched route:", req.method, req.url);
  res.status(404).json({ message: `Route ${req.method} ${req.url} not found` });
});

// Error middleware (ALWAYS LAST)
app.use(errorMiddleware);