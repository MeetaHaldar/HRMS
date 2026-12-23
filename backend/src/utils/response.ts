import type { Response } from "express";
import type { PageMeta } from "./pagination";

export const ok = (res: Response, data: unknown, meta?: PageMeta | Record<string, unknown>, status = 200) =>
  res.status(status).json(meta ? { success: true, data, meta } : { success: true, data });

export const created = (res: Response, data: unknown) => ok(res, data, undefined, 201);
