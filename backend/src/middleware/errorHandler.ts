import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { ZodError } from "zod";
import { logger } from "../config/logger";
import { AppError } from "../utils/AppError";

interface ErrorBody {
  success: false;
  error: { code: string; message: string; details?: unknown };
}

const send = (res: Response, status: number, code: string, message: string, details?: unknown) => {
  const body: ErrorBody = { success: false, error: { code, message } };
  if (details !== undefined) body.error.details = details;
  res.status(status).json(body);
};

export function notFoundHandler(req: Request, res: Response) {
  send(res, 404, "NOT_FOUND", `Route ${req.method} ${req.path} not found`);
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) return send(res, err.statusCode, err.code, err.message, err.details);

  if (err instanceof ZodError) {
    return send(
      res,
      400,
      "VALIDATION_ERROR",
      "Request validation failed",
      err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    );
  }

  if (err instanceof mongoose.Error.ValidationError) {
    return send(
      res,
      400,
      "VALIDATION_ERROR",
      "Data validation failed",
      Object.values(err.errors).map((e) => ({ path: e.path, message: e.message })),
    );
  }
  if (err instanceof mongoose.Error.CastError) return send(res, 400, "BAD_REQUEST", `Invalid value for ${err.path}`);

  const e = err as { code?: number; keyValue?: Record<string, unknown>; type?: string; status?: number };
  if (e?.code === 11000) {
    return send(res, 409, "CONFLICT", "A record with the same unique value already exists", {
      fields: Object.keys(e.keyValue ?? {}),
    });
  }
  // body-parser errors
  if (e?.type === "entity.parse.failed") return send(res, 400, "BAD_REQUEST", "Malformed JSON body");
  if (e?.type === "entity.too.large") return send(res, 413, "PAYLOAD_TOO_LARGE", "Request body too large");

  logger.error({ err, requestId: req.requestId }, "Unhandled error");
  send(res, 500, "INTERNAL_ERROR", "Something went wrong");
}
