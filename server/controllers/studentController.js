// Admin-only student management (routes in userRouter.js).
import { Op } from "sequelize";
import catchAsyncErrors from "../middlewares/catchAsyncErrors.js";
import ErrorHandler from "../middlewares/errorMiddleware.js";
import { User } from "../models/index.js";
import { parseId } from "../utils/parseId.js";
import { validateStudent } from "../utils/studentFields.js";
import { canSendLinkEmails } from "../utils/sendEmail.js";
import { emailFailureReason } from "../utils/emailFailure.js";
import { createStudentAccount, findConflict, updateStudentProfile } from "../services/studentAccounts.js";
import { dailyLimit, pendingStudent, sendSetupEmail } from "../services/inviteQueue.js";

const EMAIL_NOT_SET_UP = "Email is not set up on this server, so no link can be sent";

const readStudent = (body) => {
  const { values, errors, warnings } = validateStudent(body, { strict: true });
  if (errors.length) throw new ErrorHandler(errors.join(". "), 400);
  return { values, warnings };
};

// Only students can be managed here; admins are never matched
const findStudent = async (req) => {
  const id = parseId(req.params.id);
  const student = id && (await User.findOne({ where: { id, role: "user", accountVerified: true } }));
  if (!student) throw new ErrorHandler("Student not found", 404);
  return student;
};

export const createStudent = catchAsyncErrors(async (req, res, next) => {
  const { values } = readStudent(req.body);

  const conflict = await findConflict(values);
  if (conflict) return next(new ErrorHandler(conflict, 400));

  const student = await createStudentAccount(values);

  let message = "Student added. A link to create a password was emailed to them.";
  try {
    await sendSetupEmail(student);
  } catch (error) {
    console.error(`❌ Setup email for user ${student.id} failed:`, error.message);
    message = "Student added, but the setup email could not be sent. Use Resend later.";
  }

  res.status(201).json({ success: true, message, user: { ...student.adminJSON(), activeBorrows: 0 } });
});

export const getStudent = catchAsyncErrors(async (req, res) => {
  const student = await findStudent(req);
  res.status(200).json({ success: true, user: student.adminJSON() });
});

export const updateStudent = catchAsyncErrors(async (req, res, next) => {
  const student = await findStudent(req);
  const { values } = readStudent(req.body);

  const conflict = await findConflict(values, student.id);
  if (conflict) return next(new ErrorHandler(conflict, 400));

  const { user, emailChanged } = await updateStudentProfile(student, values);
  res.status(200).json({
    success: true,
    message:
      emailChanged && !user.passwordSetAt
        ? "Student updated. The email changed, so send the setup link again."
        : "Student updated",
    user: user.adminJSON(),
  });
});

export const setStudentStatus = catchAsyncErrors(async (req, res, next) => {
  const { isActive } = req.body;
  if (typeof isActive !== "boolean") return next(new ErrorHandler("isActive must be true or false", 400));

  const student = await findStudent(req);
  student.isActive = isActive;
  if (!isActive) {
    student.set({
      setupToken: null,
      setupTokenExpire: null,
      resetPasswordToken: null,
      resetPasswordExpire: null,
      inviteQueuedAt: null,
    });
  }
  await student.save();

  res.status(200).json({
    success: true,
    message: isActive ? "Account activated" : "Account deactivated",
    user: student.adminJSON(),
  });
});

export const resendInvite = catchAsyncErrors(async (req, res, next) => {
  const student = await findStudent(req);
  if (!student.isActive) return next(new ErrorHandler("Activate this account first", 400));
  if (student.passwordSetAt) {
    return next(new ErrorHandler("This student already has a password. They can use Forgot Password.", 400));
  }
  if (!canSendLinkEmails()) return next(new ErrorHandler(EMAIL_NOT_SET_UP, 400));

  try {
    await sendSetupEmail(student);
  } catch (error) {
    console.error(`❌ Setup email for user ${student.id} failed:`, error.message);
    return next(new ErrorHandler(`${emailFailureReason(error)}. Please try again later.`, 502));
  }
  res.status(200).json({ success: true, message: "Setup link sent", user: student.adminJSON() });
});

// Queue many setup emails. With `ids`, those students; without, every pending
// student who has no working link.
export const queueInvites = catchAsyncErrors(async (req, res, next) => {
  const { ids } = req.body;
  if (ids !== undefined && (!Array.isArray(ids) || ids.length > 10000)) {
    return next(new ErrorHandler("ids must be a list of student ids", 400));
  }
  if (!canSendLinkEmails()) return next(new ErrorHandler(EMAIL_NOT_SET_UP, 400));

  const where = { ...pendingStudent, inviteQueuedAt: null };
  if (ids) {
    where.id = { [Op.in]: ids.map(parseId).filter(Boolean) };
  } else {
    where[Op.or] = [{ setupTokenExpire: null }, { setupTokenExpire: { [Op.lt]: new Date() } }];
  }

  const [queued] = await User.update({ inviteQueuedAt: new Date(), inviteError: null }, { where });

  res.status(200).json({
    success: true,
    queued,
    message: queued
      ? `${queued} setup email${queued === 1 ? "" : "s"} queued. They are sent a few at a time, up to ${dailyLimit()} a day.`
      : "No students are waiting for a setup email",
  });
});
