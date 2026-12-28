import { Op } from "sequelize";
import ErrorHandler from "../middlewares/errorMiddleware.js";
import { User } from "../models/index.js";
import bcrypt from "bcryptjs";
import catchAsyncErrors from "../middlewares/catchAsyncErrors.js";
import { sendToken } from "../utils/sendToken.js";
import { sendEmail, canSendLinkEmails } from "../utils/sendEmail.js";
import { generateForgotPasswordEmailTemplate } from "../utils/emailTemplates.js";
import { appUrl } from "../utils/appUrl.js";
import crypto from "crypto";

const normalizeEmail = (email) => String(email || "").trim().toLowerCase();
const hashToken = (token) => crypto.createHash("sha256").update(String(token)).digest("hex");

// Compared against when there is no usable account, so that every failed login
// takes about the same time
const DUMMY_HASH = bcrypt.hashSync("no-account-has-this-password", 10);

// ─── Login ───────────────────────────────────────────────────────────────────
export const login = catchAsyncErrors(async (req, res, next) => {
  const password = typeof req.body.password === "string" ? req.body.password : "";
  const email = normalizeEmail(req.body.email);

  if (!email || !password) {
    return next(new ErrorHandler("Please provide email and password", 400));
  }

  const user = await User.scope("withPassword").findOne({ where: { email } });
  const canLogin = Boolean(user?.accountVerified && user.isActive && user.passwordSetAt && user.password);
  const isPasswordMatched = await bcrypt.compare(password, canLogin ? user.password : DUMMY_HASH);

  // One message for every failure: it must not reveal which accounts exist
  if (!canLogin || !isPasswordMatched) {
    return next(new ErrorHandler("Invalid email or password", 401));
  }

  sendToken(user, 200, "Logged in successfully", res);
});

// ─── Logout ──────────────────────────────────────────────────────────────────
export const logout = catchAsyncErrors(async (req, res, next) => {
  res
    .status(200)
    .cookie("token", null, {
      expires: new Date(Date.now()),
      httpOnly: true,
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      secure: process.env.NODE_ENV === "production",
    })
    .json({
      success: true,
      message: "Logged out successfully",
    });
});

// ─── Get User Details ─────────────────────────────────────────────────────────
export const getUserDetails = catchAsyncErrors(async (req, res, next) => {
  const user = req.user;
  res.status(200).json({
    success: true,
    user,
  });
});

// ─── Forgot Password ──────────────────────────────────────────────────────────
const RESET_SENT = "A password reset link has been sent to your email. It expires in 10 minutes.";

const sendResetLink = async (user) => {
  if (!canSendLinkEmails()) {
    console.error("❌ Password reset email not sent: SMTP is not configured");
    return;
  }
  const resetToken = user.generatePasswordResetToken();
  await user.save();
  try {
    const message = generateForgotPasswordEmailTemplate(`${appUrl()}/password/reset/${resetToken}`);
    await sendEmail(user.email, "Library password recovery", message);
  } catch (error) {
    console.error("❌ Password reset email failed:", error.message);
    await User.update(
      { resetPasswordToken: null, resetPasswordExpire: null },
      { where: { id: user.id, resetPasswordToken: hashToken(resetToken) } }
    );
  }
};

export const forgotPassword = catchAsyncErrors(async (req, res, next) => {
  const email = normalizeEmail(req.body.email);
  if (!email) {
    return next(new ErrorHandler("Please provide your email", 400));
  }

  // The library wants people told when the address is wrong. It does let someone test
  // whether an email is registered; the rate limit on this route keeps that slow
  const user = await User.findOne({ where: { email } });
  if (!user) return next(new ErrorHandler("User not found. Please contact the library.", 404));
  if (!user.accountVerified || !user.isActive) {
    return next(new ErrorHandler("Your account is not active. Please contact the library.", 403));
  }

  // Answered before the email goes out, so the page does not wait for the mail server
  res.status(200).json({ success: true, message: RESET_SENT });
  sendResetLink(user).catch((error) => console.error("❌ Password reset failed:", error.message));
});

// ─── Set / Reset Password ─────────────────────────────────────────────────────
const readNewPassword = (body) => {
  const { password, confirmPassword } = body;
  if (typeof password !== "string" || typeof confirmPassword !== "string" || !password || !confirmPassword) {
    throw new ErrorHandler("Please fill all password fields", 400);
  }
  if (password !== confirmPassword) {
    throw new ErrorHandler("Password and confirm password do not match", 400);
  }
  if (password.length < 6 || password.length > 20) {
    throw new ErrorHandler("Password must be at least 6 and at most 20 characters long", 400);
  }
  return password;
};

// Saves the password if the emailed token is still valid, and uses up every
// outstanding link for the account in the same statement, so a link works once
const usePasswordLink = async (req, { tokenField, expireField, invalidMessage, only = {} }) => {
  const where = {
    ...only,
    [tokenField]: hashToken(req.params.token),
    [expireField]: { [Op.gt]: new Date() },
    accountVerified: true,
    isActive: true,
  };

  const user = await User.findOne({ where });
  if (!user) throw new ErrorHandler(invalidMessage, 400);

  const password = await bcrypt.hash(readNewPassword(req.body), 10);

  const [count] = await User.update(
    {
      password,
      passwordSetAt: new Date(),
      resetPasswordToken: null,
      resetPasswordExpire: null,
      setupToken: null,
      setupTokenExpire: null,
      inviteQueuedAt: null,
      inviteError: null,
    },
    { where: { ...where, id: user.id } }
  );
  if (!count) throw new ErrorHandler(invalidMessage, 400);

  return User.findByPk(user.id);
};

export const resetPassword = catchAsyncErrors(async (req, res) => {
  const user = await usePasswordLink(req, {
    tokenField: "resetPasswordToken",
    expireField: "resetPasswordExpire",
    invalidMessage: "Invalid or expired password reset token",
  });
  sendToken(user, 200, "Password reset successfully", res);
});

// First password of an admin-created student. No automatic login.
export const setupPassword = catchAsyncErrors(async (req, res) => {
  await usePasswordLink(req, {
    tokenField: "setupToken",
    expireField: "setupTokenExpire",
    invalidMessage: "This link is invalid, already used or expired. Ask the library to send a new one.",
    only: { passwordSetAt: null }, // never replaces an existing password
  });
  res.status(200).json({ success: true, message: "Password created. You can now log in." });
});

// ─── Update Password ──────────────────────────────────────────────────────────
export const updatePassword = catchAsyncErrors(async (req, res, next) => {
  const user = await User.scope("withPassword").findByPk(req.user.id);

  const { currentPassword, newPassword, confirmNewPassword } = req.body;

  if (!currentPassword || !newPassword || !confirmNewPassword) {
    return next(new ErrorHandler("Please fill all password fields", 400));
  }

  const isPasswordMatched = await bcrypt.compare(
    currentPassword,
    user.password
  );
  if (!isPasswordMatched) {
    return next(new ErrorHandler("Current password is incorrect", 400));
  }

  if (newPassword.length < 6 || newPassword.length > 20) {
    return next(
      new ErrorHandler(
        "New password must be between 6 and 20 characters",
        400
      )
    );
  }

  if (newPassword !== confirmNewPassword) {
    return next(
      new ErrorHandler(
        "New password and confirm password do not match",
        400
      )
    );
  }

  user.password = await bcrypt.hash(newPassword, 10);
  await user.save();

  sendToken(user, 200, "Password updated successfully", res);
});
