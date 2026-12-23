import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import mongoose from "mongoose";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env";
import { buildOpenApi } from "./docs/registry";
import { authRateLimiter } from "./middleware/rateLimiter";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { requestLogger } from "./middleware/requestLogger";
import { modules } from "./modules";

export function createApp(): Express {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  app.use(requestLogger);
  app.use(helmet());
  app.use(
    cors({
      origin(origin, cb) {
        // Allow non-browser clients (no Origin header) and the configured allowlist only.
        if (!origin || env.CORS_ORIGINS.includes(origin)) return cb(null, true);
        cb(null, false);
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "1mb" }));

  app.get("/health", (_req, res) => {
    const db = mongoose.connection.readyState === 1 ? "up" : "down";
    res.status(db === "up" ? 200 : 503).json({ success: db === "up", data: { status: db === "up" ? "ok" : "degraded", db, uptime: process.uptime() } });
  });

  const spec = buildOpenApi();
  app.get("/api/docs.json", (_req, res) => res.json(spec));
  // Swagger UI needs inline scripts/styles, so relax CSP for the docs route only.
  app.use("/api/docs", helmet({ contentSecurityPolicy: false }), swaggerUi.serve, swaggerUi.setup(spec));

  app.use("/api/v1/auth", authRateLimiter);
  for (const m of modules) app.use(`/api/v1${m.basePath}`, m.router);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
