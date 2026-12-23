import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { AppError } from "../utils/AppError";
import { ROLES, type Role } from "../utils/roles";

export interface AuthUser {
  id: string;
  role: Role;
  companyId: string | null;
  employeeId: string | null;
}

declare module "express-serve-static-core" {
  interface Request {
    user?: AuthUser;
    requestId?: string;
  }
}

interface AccessPayload {
  sub: string;
  role: Role;
  companyId: string | null;
  employeeId: string | null;
  typ: "access";
}

export function signAccessToken(user: AuthUser): string {
  const payload: AccessPayload = {
    sub: user.id,
    role: user.role,
    companyId: user.companyId,
    employeeId: user.employeeId,
    typ: "access",
  };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_TTL as jwt.SignOptions["expiresIn"],
    algorithm: "HS256",
  });
}

/** Verifies the bearer access token. Stateless: no DB or session lookup. */
export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return next(AppError.unauthorized());
  try {
    const p = jwt.verify(header.slice(7), env.JWT_ACCESS_SECRET, { algorithms: ["HS256"] }) as AccessPayload;
    if (p.typ !== "access" || !ROLES.includes(p.role)) return next(AppError.unauthorized("Invalid token"));
    req.user = { id: p.sub, role: p.role, companyId: p.companyId ?? null, employeeId: p.employeeId ?? null };
    next();
  } catch {
    next(AppError.unauthorized("Invalid or expired token"));
  }
}

/** Role guard (RBAC). */
export const requireRole =
  (roles: readonly Role[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(AppError.unauthorized());
    if (!roles.includes(req.user.role)) return next(AppError.forbidden());
    next();
  };

/** Tenant guard: the route operates on company data, so the caller needs a company. */
export function requireTenant(req: Request, _res: Response, next: NextFunction) {
  if (!req.user?.companyId) return next(AppError.forbidden("Company context required"));
  next();
}
