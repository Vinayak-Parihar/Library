class ErrorHandler extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
  }
}

export const errorMiddleware = (err, req, res, next) => {
  // Default values
  err.statusCode = err.statusCode || 500;
  err.message = err.message || "Internal Server Error";

  // Duplicate key (MySQL unique index)
  if (err.name === "SequelizeUniqueConstraintError") {
    const field = err.errors?.[0]?.path || Object.keys(err.fields || {})[0] || "Value";

    err = new ErrorHandler(
      `${field} already exists. Please use a different ${field}.`,
      400
    );
  }

  // Model validation error
  if (err.name === "SequelizeValidationError") {
    const message = (err.errors || []).map((e) => e.message).join(", ");

    err = new ErrorHandler(message || "Validation failed", 400);
  }

  // Missing related row (e.g. a borrow pointing to a user that does not exist)
  if (err.name === "SequelizeForeignKeyConstraintError") {
    err = new ErrorHandler("Related record not found", 400);
  }

  // Other database errors: log the details, return a generic message
  if (err.name === "SequelizeDatabaseError" || err.name === "SequelizeConnectionError") {
    console.error("Database error:", err.message);
    err = new ErrorHandler("Database error", 500);
  }

  // Invalid JWT
  if (err.name === "JsonWebTokenError") {
    err = new ErrorHandler(
      "Invalid token. Please login again.",
      401
    );
  }

  // Expired JWT
  if (err.name === "TokenExpiredError") {
    err = new ErrorHandler(
      "Token has expired. Please login again.",
      401
    );
  }

  return res.status(err.statusCode).json({
    success: false,
    message: err.message,
  });
};

export default ErrorHandler;