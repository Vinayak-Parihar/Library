import express from "express";
import { forgotPassword, getUserDetails, login, logout, resetPassword, setupPassword, updatePassword } from "../controllers/authController.js";
import { getMyProfile, submitProfileRequest } from "../controllers/profileRequestController.js";
import { isAuthenticated } from "../middlewares/authMiddleware.js";
import { forgotPasswordLimits, loginLimits, passwordLinkLimit } from "../middlewares/rateLimit.js";


const router = express.Router();

// There is no public sign-up: only an Admin creates accounts (see userRouter.js)
router.post("/login", loginLimits, login);
router.get("/logout",isAuthenticated, logout);
router.get("/me", isAuthenticated, getUserDetails);
router.get("/me/profile", isAuthenticated, getMyProfile);
router.post("/me/profile/request", isAuthenticated, submitProfileRequest);
router.post("/password/forgot", forgotPasswordLimits, forgotPassword);
router.put("/password/reset/:token", passwordLinkLimit, resetPassword);
router.put("/password/setup/:token", passwordLinkLimit, setupPassword);
router.put("/password/update",isAuthenticated,updatePassword);

export default router;
