// Small in-memory rate limiter (the app runs as one Node process).
import ErrorHandler from "./errorMiddleware.js";

/**
 * Allows `max` requests per `windowMs` for each key.
 * onlyFailures: successful requests are not counted, so many students behind
 * one college IP address can sign in normally.
 */
export const rateLimit = ({ windowMs, max, key = (req) => req.ip, onlyFailures = false }) => {
  const hits = new Map(); // key -> { count, resetAt }

  setInterval(() => {
    const now = Date.now();
    for (const [k, entry] of hits) if (entry.resetAt <= now) hits.delete(k);
  }, windowMs).unref();

  return (req, res, next) => {
    const now = Date.now();
    const k = key(req);
    let entry = hits.get(k);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(k, entry);
    }

    if (entry.count >= max) {
      const seconds = Math.ceil((entry.resetAt - now) / 1000);
      res.set("Retry-After", String(seconds));
      const minutes = Math.ceil(seconds / 60);
      return next(
        new ErrorHandler(`Too many attempts. Please try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`, 429)
      );
    }

    entry.count += 1;
    if (onlyFailures) {
      res.on("finish", () => {
        if (res.statusCode < 400) entry.count -= 1;
      });
    }
    next();
  };
};

const MINUTES = 60 * 1000;
const emailKey = (req) => `${req.ip}|${String(req.body?.email || "").trim().toLowerCase()}`;

export const loginLimits = [
  rateLimit({ windowMs: 15 * MINUTES, max: 10, key: emailKey, onlyFailures: true }),
  rateLimit({ windowMs: 15 * MINUTES, max: 100, onlyFailures: true }),
];
export const forgotPasswordLimits = [
  rateLimit({ windowMs: 15 * MINUTES, max: 3, key: emailKey }),
  rateLimit({ windowMs: 15 * MINUTES, max: 60 }),
];
// Setting or resetting a password with a link
export const passwordLinkLimit = rateLimit({ windowMs: 15 * MINUTES, max: 50, onlyFailures: true });
// AI requests cost money and the free quota is shared, so each person gets a few at a time
export const aiLimit = rateLimit({ windowMs: 10 * MINUTES, max: 10, key: (req) => req.user.id });
