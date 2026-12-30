// An error whose message is written for the person using the site
class ErrorHandler extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
  }
}

export const GENERIC_ERROR = "Something went wrong on our side. Please try again. If it keeps happening, tell the librarian.";

// Friendly names for the unique columns; any other index name stays private
const UNIQUE_FIELDS = { email: "email", users_library_no_unique: "library number", libraryNo: "library number", name: "name" };

// Sequelize words its built-in checks with table and column names
const validationMessage = (item) => {
  if (item.type === "notNull Violation") return `${item.path} is required`;
  return /^Validation \w+ on \w+ failed$/.test(item.message) ? `${item.path} is not valid` : item.message;
};

// Turns any error into { status, message } that is safe to send to a browser.
// `log` is true when the details are only useful to whoever runs the server.
export const toSafeError = (err) => {
  if (err instanceof ErrorHandler) return { status: err.statusCode || 500, message: err.message, log: false };

  switch (err?.name) {
    case "SequelizeUniqueConstraintError": {
      const key = err.errors?.[0]?.path || Object.keys(err.fields || {})[0];
      const field = UNIQUE_FIELDS[key];
      return {
        status: 400,
        message: field ? `That ${field} is already in use. Please use a different ${field}.` : "That already exists.",
        log: false,
      };
    }
    case "SequelizeValidationError":
      return { status: 400, message: (err.errors || []).map(validationMessage).join(", ") || "Validation failed", log: false };
    case "SequelizeForeignKeyConstraintError":
      return { status: 400, message: "Related record not found", log: true };
    case "SequelizeConnectionError":
    case "SequelizeConnectionRefusedError":
    case "SequelizeConnectionAcquireTimeoutError":
    case "SequelizeHostNotFoundError":
    case "SequelizeAccessDeniedError":
      return { status: 503, message: "The library records cannot be reached just now. Please try again in a minute.", log: true };
    case "JsonWebTokenError":
      return { status: 401, message: "Invalid token. Please login again.", log: false };
    case "TokenExpiredError":
      return { status: 401, message: "Token has expired. Please login again.", log: false };
    default:
  }

  // Errors from reading the request body
  if (err?.type === "entity.parse.failed") {
    return { status: 400, message: "The request could not be read. Refresh the page and try again.", log: true };
  }
  if (err?.type === "entity.too.large") return { status: 413, message: "That is too much data to send at once.", log: false };
  if (/^Unexpected end of (form|multipart)/i.test(err?.message || "")) {
    return { status: 400, message: "The upload was interrupted. Please try again.", log: true };
  }

  // Anything else was not written for users: keep its text on the server
  const status = Number(err?.statusCode || err?.status);
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: status >= 400 && status < 500 ? "That request could not be completed." : GENERIC_ERROR,
    log: true,
  };
};

// Express knows an error handler by its four parameters
export const errorMiddleware = (err, req, res, next) => {
  const { status, message, log } = toSafeError(err);
  if (log) console.error(`❌ ${req.method} ${req.originalUrl} -> ${status}:`, err?.stack || err);
  if (res.headersSent) return next(err);
  return res.status(status).json({ success: false, message });
};

export default ErrorHandler;
