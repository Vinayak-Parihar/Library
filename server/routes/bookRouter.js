import express from 'express';

import { isAuthenticated, isAuthorized } from '../middlewares/authMiddleware.js';

import {
  addBook,
  deleteBook,
  getAllBooks,
} from '../controllers/bookController.js';


const router = express.Router();

router.post(
  "/admin/add",
  isAuthenticated,
  isAuthorized("admin"),
  addBook
);

router.get("/", getAllBooks);
router.delete("/:id", isAuthenticated, isAuthorized("admin"), deleteBook);


export default router;