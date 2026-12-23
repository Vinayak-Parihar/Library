import { fn, col } from "sequelize";
import catchAsyncErrors from "../middlewares/catchAsyncErrors.js";
import ErrorHandler from "../middlewares/errorMiddleware.js";
import { User, Borrow } from "../models/index.js";
import bcrypt from "bcryptjs";
import { v2 as cloudinary } from "cloudinary";
import { parseStudentFields } from "../utils/studentFields.js";

export const getUsers = catchAsyncErrors(async (req, res, next) => {
  // One query for all active-borrow counts instead of one per user
  const [users, counts] = await Promise.all([
    User.findAll({ where: { accountVerified: true }, order: [["createdAt", "DESC"]] }),
    Borrow.findAll({
      attributes: ["userId", [fn("COUNT", col("id")), "activeBorrows"]],
      where: { returned: false },
      group: ["userId"],
      raw: true,
    }),
  ]);

  const countByUser = new Map(counts.map((c) => [c.userId, Number(c.activeBorrows)]));

  res.status(200).json({
    success: true,
    users: users.map((user) => ({
      ...user.toJSON(),
      activeBorrows: countByUser.get(user.id) || 0,
    })),
  });
});

export const getAllUsers = catchAsyncErrors(async (req, res, next) => {
  const users = await User.findAll({ where: { accountVerified: true } });
  res.status(200).json({ success: true, count: users.length, users });
});

// Admin adds a student directly: no OTP, the account is verified at once.
// The admin's own session is left alone (no sendToken here).
export const addNewUser = catchAsyncErrors(async (req, res, next) => {
  const name = String(req.body.name || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");

  if (!name || !email || !password) {
    return next(new ErrorHandler("Name, email and password are required", 400));
  }
  if (password.length < 6) {
    return next(new ErrorHandler("Password must be at least 6 characters", 400));
  }

  const student = parseStudentFields(req.body);
  if (student.error) return next(student.error);

  // A pending (unverified) self-registration with this email is taken over
  const existing = await User.findOne({ where: { email } });
  if (existing && existing.accountVerified) {
    return next(new ErrorHandler("User with this email already exists", 400));
  }

  const user = existing || User.build({ email });
  user.set({
    name,
    password: await bcrypt.hash(password, 10),
    role: "user",
    accountVerified: true,
    verificationCode: null,
    verificationCodeExpire: null,
    ...student,
  });
  await user.save();

  res.status(201).json({
    success: true,
    message: "User added successfully",
    user: { ...user.toJSON(), activeBorrows: 0 },
  });
});

const cloudinaryConfigured = () =>
  Boolean(
    process.env.CLOUDINARY_CLIENT_NAME &&
      process.env.CLOUDINARY_CLIENT_API &&
      process.env.CLOUDINARY_CLIENT_SECRET
  );

// Admin adds another admin. The photo is optional (it needs Cloudinary), and
// the creating admin stays logged in as themselves (no sendToken here).
export const registerNewAdmin = catchAsyncErrors(async (req, res, next) => {
  const name = String(req.body.name || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");

  if (!name || !email || !password) {
    return next(new ErrorHandler("Name, email and password are required", 400));
  }
  if (password.length < 6) {
    return next(new ErrorHandler("Password must be at least 6 characters", 400));
  }

  const avatar = req.files?.avatar;
  const allowedTypes = ["image/jpeg", "image/png", "image/jpg"];
  if (avatar && !allowedTypes.includes(avatar.mimetype)) {
    return next(new ErrorHandler("Only JPEG, PNG and JPG images are allowed", 400));
  }

  // A pending (unverified) self-registration with this email is taken over
  const existing = await User.findOne({ where: { email } });
  if (existing && existing.accountVerified) {
    return next(new ErrorHandler("User with this email already exists", 400));
  }

  let photo = null;
  let photoSkipped = false;
  if (avatar && cloudinaryConfigured()) {
    try {
      const uploaded = await cloudinary.uploader.upload(avatar.tempFilePath, {
        folder: "SHELF_SYNC_ADMINS",
        resource_type: "auto",
      });
      photo = { avatarUrl: uploaded.secure_url, avatarPublicId: uploaded.public_id };
    } catch (error) {
      return next(new ErrorHandler(`Photo upload failed: ${error.message}`, 500));
    }
  } else if (avatar) {
    photoSkipped = true;
  }

  const admin = existing || User.build({ email });
  admin.set({
    name,
    password: await bcrypt.hash(password, 10),
    role: "admin",
    accountVerified: true,
    verificationCode: null,
    verificationCodeExpire: null,
    avatarUrl: photo?.avatarUrl ?? null,
    avatarPublicId: photo?.avatarPublicId ?? null,
  });
  await admin.save();

  res.status(201).json({
    success: true,
    message: photoSkipped
      ? "Admin added (photo not saved: image upload is not set up)"
      : "Admin added successfully",
    user: { ...admin.toJSON(), activeBorrows: 0 },
  });
});
