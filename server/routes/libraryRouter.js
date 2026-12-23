import express from "express";
import {
  publicStatus,
  scan,
  myLibrary,
  getVisits,
  adminCheckout,
  getQr,
  rotateQr,
  getHolidays,
  addHoliday,
  deleteHoliday,
} from "../controllers/libraryController.js";
import { isAuthenticated, isAuthorized } from "../middlewares/authMiddleware.js";

const router = express.Router();

// Public (landing page)
router.get("/status", publicStatus);

// Students
router.post("/scan", isAuthenticated, scan);
router.get("/me", isAuthenticated, myLibrary);
router.get("/holidays", isAuthenticated, getHolidays);

// Admins
router.get("/visits", isAuthenticated, isAuthorized("admin"), getVisits);
router.post("/visits/:id/checkout", isAuthenticated, isAuthorized("admin"), adminCheckout);
router.get("/qr", isAuthenticated, isAuthorized("admin"), getQr);
router.post("/qr/rotate", isAuthenticated, isAuthorized("admin"), rotateQr);
router.post("/holidays", isAuthenticated, isAuthorized("admin"), addHoliday);
router.delete("/holidays/:id", isAuthenticated, isAuthorized("admin"), deleteHoliday);

export default router;
