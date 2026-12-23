import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { authenticate, requireRole, requireTenant, type AuthUser } from "../middleware/auth";
import { asyncHandler } from "./asyncHandler";
import type { Role } from "./roles";
import { registerDoc } from "../docs/registry";

type Method = "get" | "post" | "put" | "patch" | "delete";
const EMPTY = z.strictObject({});
type Empty = typeof EMPTY;

export interface RouteOpts<B extends z.ZodType, Q extends z.ZodType, P extends z.ZodType> {
  summary: string;
  /** Required: who may call this route. "public" means no authentication. */
  roles: readonly Role[] | "public";
  body?: B;
  query?: Q;
  params?: P;
  /** Defaults to true for authenticated routes, except SUPER_ADMIN-only routes. */
  tenant?: boolean;
  status?: number;
}

export interface Ctx<B, Q, P> {
  body: B;
  query: Q;
  params: P;
  /** Present on authenticated routes. */
  user: AuthUser;
  /** Present on tenant routes. */
  companyId: string;
  req: Request;
  res: Response;
}

export interface Result {
  data: unknown;
  meta?: object;
}

/**
 * Builds a router where every route must declare its roles and Zod schemas.
 * Body, query and params are always validated (unknown keys rejected by default),
 * and the route is registered in the OpenAPI document.
 */
export function defineRoutes(basePath: string, tag: string) {
  const router = Router();

  function add<B extends z.ZodType = Empty, Q extends z.ZodType = Empty, P extends z.ZodType = Empty>(
    method: Method,
    path: string,
    opts: RouteOpts<B, Q, P>,
    handler: (ctx: Ctx<z.output<B>, z.output<Q>, z.output<P>>) => Promise<Result>,
  ) {
    const hasParams = path.includes(":");
    if (hasParams && !opts.params) throw new Error(`Route ${method.toUpperCase()} ${basePath}${path} needs a params schema`);
    if (["post", "put", "patch"].includes(method) && !opts.body) {
      throw new Error(`Route ${method.toUpperCase()} ${basePath}${path} needs a body schema`);
    }
    const bodySchema = (opts.body ?? EMPTY) as z.ZodType;
    const querySchema = (opts.query ?? EMPTY) as z.ZodType;
    const paramsSchema = (opts.params ?? EMPTY) as z.ZodType;

    const isPublic = opts.roles === "public";
    const roles = isPublic ? [] : (opts.roles as Role[]);
    const tenant = !isPublic && (opts.tenant ?? !(roles.length === 1 && roles[0] === "SUPER_ADMIN"));

    const middleware = [];
    if (!isPublic) middleware.push(authenticate, requireRole(roles));
    if (tenant) middleware.push(requireTenant);

    router[method](
      path,
      ...middleware,
      asyncHandler(async (req, res) => {
        // Bodies are only meaningful on write methods; GET/DELETE bodies are ignored.
        const rawBody = ["post", "put", "patch"].includes(method) ? (req.body ?? {}) : {};
        const body = bodySchema.parse(rawBody);
        const query = querySchema.parse(req.query);
        const params = paramsSchema.parse(req.params);
        const result = await handler({
          body,
          query,
          params,
          user: req.user as AuthUser,
          companyId: req.user?.companyId as string,
          req,
          res,
        } as Ctx<z.output<B>, z.output<Q>, z.output<P>>);
        if (res.headersSent) return;
        const status = opts.status ?? (method === "post" ? 201 : 200);
        res.status(status).json(result.meta ? { success: true, data: result.data, meta: result.meta } : { success: true, data: result.data });
      }),
    );

    registerDoc({
      method,
      path: `${basePath}${path}`,
      tag,
      summary: opts.summary,
      roles: isPublic ? "public" : roles,
      body: opts.body,
      query: opts.query,
      params: opts.params,
      status: opts.status ?? (method === "post" ? 201 : 200),
    });
  }

  return {
    basePath,
    router,
    get: <Q extends z.ZodType = Empty, P extends z.ZodType = Empty>(
      path: string,
      opts: RouteOpts<Empty, Q, P>,
      h: (ctx: Ctx<Record<string, never>, z.output<Q>, z.output<P>>) => Promise<Result>,
    ) => add<Empty, Q, P>("get", path, opts, h),
    delete: <Q extends z.ZodType = Empty, P extends z.ZodType = Empty>(
      path: string,
      opts: RouteOpts<Empty, Q, P>,
      h: (ctx: Ctx<Record<string, never>, z.output<Q>, z.output<P>>) => Promise<Result>,
    ) => add<Empty, Q, P>("delete", path, opts, h),
    post: <B extends z.ZodType, Q extends z.ZodType = Empty, P extends z.ZodType = Empty>(
      path: string,
      opts: RouteOpts<B, Q, P> & { body: B },
      h: (ctx: Ctx<z.output<B>, z.output<Q>, z.output<P>>) => Promise<Result>,
    ) => add<B, Q, P>("post", path, opts, h),
    put: <B extends z.ZodType, Q extends z.ZodType = Empty, P extends z.ZodType = Empty>(
      path: string,
      opts: RouteOpts<B, Q, P> & { body: B },
      h: (ctx: Ctx<z.output<B>, z.output<Q>, z.output<P>>) => Promise<Result>,
    ) => add<B, Q, P>("put", path, opts, h),
    patch: <B extends z.ZodType, Q extends z.ZodType = Empty, P extends z.ZodType = Empty>(
      path: string,
      opts: RouteOpts<B, Q, P> & { body: B },
      h: (ctx: Ctx<z.output<B>, z.output<Q>, z.output<P>>) => Promise<Result>,
    ) => add<B, Q, P>("patch", path, opts, h),
  };
}

export type RouteModule = ReturnType<typeof defineRoutes>;
