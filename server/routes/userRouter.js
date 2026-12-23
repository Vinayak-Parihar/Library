import express from "express";

import {
  getUsers,
  addNewUser,
  registerNewAdmin,
} from "../controllers/userController.js";

import {
  isAuthenticated,
  isAuthorized,
} from "../middlewares/authMiddleware.js";

const router = express.Router();

/*
================================
ADMIN ROUTES
================================
*/

// 👥 Get all users
router.get(
  "/",
  isAuthenticated,
  isAuthorized("admin"),
  getUsers
);

// 🎓 Add a student (verified, no OTP)
router.post(
  "/",
  isAuthenticated,
  isAuthorized("admin"),
  addNewUser
);

// 👤 Create new admin
router.post(
  "/admin",
  isAuthenticated,
  isAuthorized("admin"),
  registerNewAdmin
);

export default router;