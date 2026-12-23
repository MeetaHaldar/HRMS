import rateLimit from "express-rate-limit";
import { env } from "../config/env";

/**
 * Rate limiter for auth routes. Uses the default in-memory store, so limits are
 * per instance. For a strict global limit across replicas, plug in a shared store.
 */
export const authRateLimiter = rateLimit({
  windowMs: env.AUTH_RATE_LIMIT_WINDOW_MS,
  limit: env.AUTH_RATE_LIMIT_MAX,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      error: { code: "TOO_MANY_REQUESTS", message: "Too many requests, please try again later" },
    });
  },
});
