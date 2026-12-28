import express from "express";
import {
  createSuggestion,
  mySuggestions,
  listSuggestions,
  setSuggestionStatus,
} from "../controllers/suggestionController.js";
import { isAuthenticated, isAuthorized } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.post("/", isAuthenticated, createSuggestion);
router.get("/mine", isAuthenticated, mySuggestions);
router.get("/", isAuthenticated, isAuthorized("admin"), listSuggestions);
router.patch("/:id", isAuthenticated, isAuthorized("admin"), setSuggestionStatus);

export default router;
