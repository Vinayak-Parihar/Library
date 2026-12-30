import jwt from "jsonwebtoken";
import ErrorHandler from "./errorMiddleware.js";
import { User } from "../models/index.js";
import { parseId } from "../utils/parseId.js";

export const isAuthenticated = async (req, res, next) => {
  try {
    const token = req.cookies.token;

    if (!token) {
      return next(new ErrorHandler("Please login to access this resource", 401));
    }

    // jwt.verify throws if the token is invalid or expired
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Tokens issued by the MongoDB version carry an ObjectId: treat them as invalid
    const userId = parseId(decoded.id);
    if (!userId) {
      return next(new ErrorHandler("Invalid or expired token", 401));
    }

    const user = await User.findByPk(userId);

    if (!user) {
      return next(new ErrorHandler("User not found", 401));
    }

    // Deactivating an account ends its open sessions at once
    if (!user.isActive || !user.accountVerified) {
      return next(new ErrorHandler("This account is not active. Please contact the library.", 401));
    }

    req.user = user;
    next();
  } catch (error) {
    // Only a bad token signs people out; a database problem must not look like one
    const badToken = ["JsonWebTokenError", "TokenExpiredError", "NotBeforeError"].includes(error.name);
    return next(badToken ? new ErrorHandler("Invalid or expired token", 401) : error);
  }
};

export const isAuthorized = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(new ErrorHandler(`Role (${req.user.role}) is not allowed`, 403));
    }
    next();
  };
};
