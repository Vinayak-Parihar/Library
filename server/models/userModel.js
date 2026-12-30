import { DataTypes, Model } from "sequelize";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { sequelize } from "../database/db.js";
import { publicEmailError } from "../utils/emailFailure.js";

export const SETUP_LINK_HOURS = 72;

class User extends Model {
  // Mongo-era alias so existing code and the client can keep using _id
  get _id() {
    return this.id;
  }

  generateToken() {
    return jwt.sign({ id: this.id }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES || "7d",
    });
  }

  generatePasswordResetToken() {
    const resetToken = crypto.randomBytes(20).toString("hex");
    this.resetPasswordToken = crypto.createHash("sha256").update(resetToken).digest("hex");
    this.resetPasswordExpire = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
    return resetToken;
  }

  // Link for a new student to create a first password (72 hours, single use)
  generatePasswordSetupToken() {
    const setupToken = crypto.randomBytes(20).toString("hex");
    this.setupToken = crypto.createHash("sha256").update(setupToken).digest("hex");
    this.setupTokenExpire = new Date(Date.now() + SETUP_LINK_HOURS * 60 * 60 * 1000);
    return setupToken;
  }

  // API shape kept identical to the MongoDB version; secrets never leave the server
  toJSON() {
    const v = this.get();
    return {
      _id: v.id,
      id: v.id,
      name: v.name,
      email: v.email,
      role: v.role,
      accountVerified: v.accountVerified,
      libraryNo: v.libraryNo ?? null,
      course: v.course ?? null,
      className: v.className ?? null,
      gender: v.gender ?? null,
      avatar: v.avatarUrl ? { url: v.avatarUrl, public_id: v.avatarPublicId } : undefined,
      // Only when loaded: borrow and visit lists select a few columns
      ...(v.isActive !== undefined ? { isActive: Boolean(v.isActive) } : {}),
      ...(v.passwordSetAt !== undefined ? { passwordSet: Boolean(v.passwordSetAt) } : {}),
      ...(v.activeBorrows !== undefined ? { activeBorrows: Number(v.activeBorrows) } : {}),
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    };
  }

  // Every personal detail. Only for the person themselves (GET /auth/me/profile)
  // and the Admin: date of birth, blood group, mobile and address are not in toJSON().
  profileJSON() {
    const v = this.get();
    return {
      ...this.toJSON(),
      dob: v.dob ?? null,
      bloodGroup: v.bloodGroup ?? null,
      mobile: v.mobile ?? null,
      address: v.address ?? null,
    };
  }

  // Admin-only student management responses: the profile plus invite progress
  adminJSON() {
    const v = this.get();
    return {
      ...this.profileJSON(),
      inviteQueuedAt: v.inviteQueuedAt ?? null,
      inviteSentAt: v.inviteSentAt ?? null,
      inviteError: publicEmailError(v.inviteError),
    };
  }
}

User.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
      set(value) {
        this.setDataValue("name", typeof value === "string" ? value.trim() : value);
      },
    },
    email: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: true,
      validate: { isEmail: { msg: "Please provide a valid email" } },
      set(value) {
        this.setDataValue("email", typeof value === "string" ? value.trim().toLowerCase() : value);
      },
    },
    // NULL until an admin-created student sets a password from the emailed link
    password: { type: DataTypes.STRING(255), allowNull: true },
    role: {
      type: DataTypes.ENUM("user", "admin"),
      allowNull: false,
      defaultValue: "user",
      validate: { isIn: { args: [["user", "admin"]], msg: "Invalid role" } },
    },
    accountVerified: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    // Student profile (null for admins); allowed values live in utils/studentFields.js
    libraryNo: { type: DataTypes.STRING(20), allowNull: true },
    course: { type: DataTypes.STRING(30), allowNull: true },
    className: { type: DataTypes.STRING(10), allowNull: true },
    gender: { type: DataTypes.STRING(10), allowNull: true },
    avatarUrl: { type: DataTypes.STRING(500), allowNull: true },
    avatarPublicId: { type: DataTypes.STRING(255), allowNull: true },
    resetPasswordToken: { type: DataTypes.STRING(64), allowNull: true },
    resetPasswordExpire: { type: DataTypes.DATE, allowNull: true },
    // Left over from the old OTP sign-up; no longer written
    verificationCode: { type: DataTypes.INTEGER, allowNull: true },
    verificationCodeExpire: { type: DataTypes.DATE, allowNull: true },
    // Admin-managed student accounts. Indexes on these columns (and the unique
    // libraryNo index) are created in database/migrate.js, not here.
    dob: { type: DataTypes.DATEONLY, allowNull: true },
    bloodGroup: { type: DataTypes.STRING(5), allowNull: true },
    mobile: { type: DataTypes.STRING(15), allowNull: true },
    address: { type: DataTypes.STRING(500), allowNull: true },
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    passwordSetAt: { type: DataTypes.DATE, allowNull: true },
    setupToken: { type: DataTypes.STRING(64), allowNull: true },
    setupTokenExpire: { type: DataTypes.DATE, allowNull: true },
    inviteQueuedAt: { type: DataTypes.DATE, allowNull: true },
    inviteSentAt: { type: DataTypes.DATE, allowNull: true },
    inviteError: { type: DataTypes.STRING(255), allowNull: true },
  },
  {
    sequelize,
    modelName: "User",
    tableName: "users",
    timestamps: true,
    // Password is never loaded unless asked for with User.scope("withPassword")
    defaultScope: { attributes: { exclude: ["password"] } },
    scopes: { withPassword: { attributes: { include: ["password"] } } },
    indexes: [{ fields: ["accountVerified", "createdAt"] }, { fields: ["resetPasswordToken"] }],
  }
);

export default User;
