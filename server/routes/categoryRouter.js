import express from "express";
import { isAuthenticated, isAuthorized } from "../middlewares/authMiddleware.js";
import {
  getCategories,
  addCategory,
  updateCategory,
  deleteCategory,
} from "../controllers/categoryController.js";

const router = express.Router();

// Public: the catalog and the Add Book form both need the list
router.get("/", getCategories);

// Admin only
router.post("/", isAuthenticated, isAuthorized("admin"), addCategory);
router.put("/:id", isAuthenticated, isAuthorized("admin"), updateCategory);
router.delete("/:id", isAuthenticated, isAuthorized("admin"), deleteCategory);

export default router;
