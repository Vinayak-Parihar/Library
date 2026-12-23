import { Op } from "sequelize";
import ErrorHandler from "../middlewares/errorMiddleware.js";
import { User } from "../models/index.js";
import bcrypt from "bcryptjs";
import { sendVerificationCode } from "../utils/sendVerificationCode.js";
import catchAsyncErrors from "../middlewares/catchAsyncErrors.js";
import { sendToken } from "../utils/sendToken.js";
import { sendEmail } from "../utils/sendEmail.js";
import { generateForgotPasswordEmailTemplate } from "../utils/emailTemplates.js";
import crypto from "crypto";
import { parseStudentFields } from "../utils/studentFields.js";

const normalizeEmail = (email) => String(email || "").trim().toLowerCase();

// ─── Register ────────────────────────────────────────────────────────────────
export const register = catchAsyncErrors(async (req, res, next) => {
  const { name, password } = req.body;
  const email = normalizeEmail(req.body.email);

  if (!name || !email || !password) {
    return next(new ErrorHandler("Please fill all fields", 400));
  }

  if (password.length < 6) {
    return next(
      new ErrorHandler("Password must be at least 6 characters long", 400)
    );
  }

  const student = parseStudentFields(req.body);
  if (student.error) return next(student.error);

  // email is unique: one row per address, verified or not
  const existing = await User.findOne({ where: { email } });
  if (existing && existing.accountVerified) {
    return next(new ErrorHandler("User already exists", 400));
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  // A repeated attempt before verification reuses the pending row with a fresh OTP
  const user = existing || User.build({ email });
  user.name = name;
  user.password = hashedPassword;
  user.set(student);

  const verificationCode = user.generateVerificationCode();
  await user.save();

  // Wrapped in try/catch so a failed email doesn't crash registration
  try {
    await sendVerificationCode(verificationCode, email, res);
  } catch (emailError) {
    console.error("Verification email failed (non-fatal):", emailError.message);
    return res.status(201).json({
      success: true,
      message:
        "Registration successful but email delivery failed. Please contact support.",
    });
  }
});

// ─── Verify OTP ──────────────────────────────────────────────────────────────
export const verifyOTP = catchAsyncErrors(async (req, res, next) => {
  const { otp } = req.body;
  const email = normalizeEmail(req.body.email);

  if (!email || !otp) {
    return next(new ErrorHandler("Please provide email and OTP", 400));
  }

  const user = await User.findOne({ where: { email, accountVerified: false } });

  if (!user) {
    return next(
      new ErrorHandler(
        "No registration attempts found for this email",
        404
      )
    );
  }

  if (
    user.verificationCode !== Number(otp) ||
    !user.verificationCodeExpire ||
    user.verificationCodeExpire.getTime() < Date.now()
  ) {
    return next(new ErrorHandler("Invalid or expired OTP", 400));
  }

  user.accountVerified = true;
  user.verificationCode = null;
  user.verificationCodeExpire = null;
  await user.save();

  sendToken(user, 200, "Account verified successfully", res);
});

// ─── Login ───────────────────────────────────────────────────────────────────
export const login = catchAsyncErrors(async (req, res, next) => {
  const { password } = req.body;
  const email = normalizeEmail(req.body.email);

  if (!email || !password) {
    return next(new ErrorHandler("Please provide email and password", 400));
  }

  const user = await User.scope("withPassword").findOne({
    where: { email, accountVerified: true },
  });

  if (!user) {
    return next(
      new ErrorHandler("Invalid email or account not verified", 401)
    );
  }

  const isPasswordMatched = await bcrypt.compare(password, user.password);
  if (!isPasswordMatched) {
    return next(new ErrorHandler("Invalid password", 401));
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
export const forgotPassword = catchAsyncErrors(async (req, res, next) => {
  const email = normalizeEmail(req.body.email);
  if (!email) {
    return next(new ErrorHandler("Please provide your email", 400));
  }

  const user = await User.findOne({ where: { email, accountVerified: true } });

  if (!user) {
    return next(new ErrorHandler("Invalid email", 400));
  }

  const resetToken = user.generatePasswordResetToken();
  await user.save();

  const resetPasswordUrl = `${process.env.FRONTEND_URL}/password/reset/${resetToken}`;
  const message = generateForgotPasswordEmailTemplate(resetPasswordUrl);

  try {
    await sendEmail(user.email, "SHELFSYNC Password Recovery", message);

    res.status(200).json({
      success: true,
      message: "Password reset email sent successfully",
    });
  } catch (error) {
    user.resetPasswordToken = null;
    user.resetPasswordExpire = null;
    await user.save();

    return next(new ErrorHandler(error.message, 500));
  }
});

// ─── Reset Password ───────────────────────────────────────────────────────────
export const resetPassword = catchAsyncErrors(async (req, res, next) => {
  const resetPasswordToken = crypto
    .createHash("sha256")
    .update(req.params.token)
    .digest("hex");

  const user = await User.findOne({
    where: {
      resetPasswordToken,
      resetPasswordExpire: { [Op.gt]: new Date() },
      accountVerified: true,
    },
  });

  if (!user) {
    return next(
      new ErrorHandler("Invalid or expired password reset token", 400)
    );
  }

  const { password, confirmPassword } = req.body;

  if (!password || !confirmPassword) {
    return next(new ErrorHandler("Please fill all password fields", 400));
  }

  if (password !== confirmPassword) {
    return next(
      new ErrorHandler(
        "Password and confirm password do not match",
        400
      )
    );
  }

  if (password.length < 6 || password.length > 20) {
    return next(
      new ErrorHandler(
        "Password must be at least 6 and at most 20 characters long",
        400
      )
    );
  }

  user.password = await bcrypt.hash(password, 10);
  user.resetPasswordToken = null;
  user.resetPasswordExpire = null;
  await user.save();

  sendToken(user, 200, "Password reset successfully", res);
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
