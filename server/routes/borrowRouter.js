import express from "express";
import { isAuthenticated, isAuthorized } from "../middlewares/authMiddleware.js";

import {
  borrowBook,
  returnBook,
  getBorrowedBooks,
  getBorrowHistory,
  getOverdueBooks,
  getBorrowStats,
  getAllBorrows,
} from "../controllers/borrowController.js";

const router = express.Router();

// Books are issued and taken back at the library counter, so only an admin records them
router.post("/borrow", isAuthenticated, isAuthorized("admin"), borrowBook);
router.put("/return/:borrowId", isAuthenticated, isAuthorized("admin"), returnBook);

// The signed-in person's own records
router.get("/my-borrows", isAuthenticated, getBorrowedBooks);
router.get("/borrow-history", isAuthenticated, getBorrowHistory);

// Admin lists
router.get("/overdue", isAuthenticated, isAuthorized("admin"), getOverdueBooks);
router.get("/stats", isAuthenticated, isAuthorized("admin"), getBorrowStats);
router.get("/all", isAuthenticated, isAuthorized("admin"), getAllBorrows);

export default router;
