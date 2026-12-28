import express from "express";

import {
  getUsers,
  registerNewAdmin,
} from "../controllers/userController.js";
import {
  createStudent,
  getStudent,
  queueInvites,
  resendInvite,
  setStudentStatus,
  updateStudent,
} from "../controllers/studentController.js";
import {
  commitImport,
  getImport,
  importTemplate,
  listImports,
  previewImport,
} from "../controllers/importController.js";
import {
  approveProfileRequest,
  countProfileRequests,
  listProfileRequests,
  rejectProfileRequest,
} from "../controllers/profileRequestController.js";

import {
  isAuthenticated,
  isAuthorized,
} from "../middlewares/authMiddleware.js";

const router = express.Router();

/*
================================
ADMIN ROUTES
================================
Every route here needs a logged-in Admin. There is no delete route:
deleting a student would erase their borrow and visit history.
*/
router.use(isAuthenticated, isAuthorized("admin"));

// 👥 Get all users
router.get("/", getUsers);

// 🎓 Add a student (they set their own password from an emailed link)
router.post("/", createStudent);

// 👤 Create new admin
router.post("/admin", registerNewAdmin);

// 📥 Bulk import (declared before /students/:id)
router.get("/students/import", listImports);
router.get("/students/import/template", importTemplate);
router.post("/students/import/preview", previewImport);
router.get("/students/import/:id", getImport);
router.post("/students/import/:id/commit", commitImport);

// ✉️ Send setup emails to many students
router.post("/students/invite", queueInvites);

// ✏️ Changes students have asked for
router.get("/profile-requests", listProfileRequests);
router.get("/profile-requests/counts", countProfileRequests);
router.post("/profile-requests/:id/approve", approveProfileRequest);
router.post("/profile-requests/:id/reject", rejectProfileRequest);

router.get("/students/:id", getStudent);
router.put("/students/:id", updateStudent);
router.patch("/students/:id/status", setStudentStatus);
router.post("/students/:id/invite", resendInvite);

export default router;
