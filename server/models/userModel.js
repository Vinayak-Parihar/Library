import { DataTypes, Model } from "sequelize";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { sequelize } from "../database/db.js";

class User extends Model {
  // Mongo-era alias so existing code and the client can keep using _id
  get _id() {
    return this.id;
  }

  // OTP generate method (5 digits, 15 minutes expiry)
  generateVerificationCode() {
    const firstDigit = Math.floor(Math.random() * 9) + 1;
    const otherDigits = Math.floor(Math.random() * 10000).toString().padStart(4, "0");
    const verificationCode = parseInt(`${firstDigit}${otherDigits}`, 10);

    this.verificationCode = verificationCode;
    this.verificationCodeExpire = new Date(Date.now() + 15 * 60 * 1000);
    return verificationCode;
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
      ...(v.activeBorrows !== undefined ? { activeBorrows: Number(v.activeBorrows) } : {}),
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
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
    password: { type: DataTypes.STRING(255), allowNull: false },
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
    verificationCode: { type: DataTypes.INTEGER, allowNull: true },
    verificationCodeExpire: { type: DataTypes.DATE, allowNull: true },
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
