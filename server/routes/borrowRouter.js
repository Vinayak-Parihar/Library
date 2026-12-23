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

/*
================================
USER ROUTES
================================
*/

// 📚 Borrow a book
router.post("/borrow", isAuthenticated, borrowBook);

// 🔄 Return a book
router.put("/return/:borrowId", isAuthenticated, returnBook);

// 📖 Active borrowed books
router.get("/my-borrows", isAuthenticated, getBorrowedBooks);

// 📜 Borrow history
router.get("/borrow-history", isAuthenticated, getBorrowHistory);


/*
================================
ADMIN ROUTES
================================
*/

// ⏰ Overdue books
router.get("/overdue", isAuthenticated, isAuthorized("admin"), getOverdueBooks);

// 📊 Stats
router.get("/stats", isAuthenticated, isAuthorized("admin"), getBorrowStats);


router.get("/all", isAuthenticated, isAuthorized("admin"), getAllBorrows);

export default router;