import { z } from "zod";

interface DocEntry {
  method: string;
  path: string;
  tag: string;
  summary: string;
  roles: string[] | "public";
  body?: z.ZodType;
  query?: z.ZodType;
  params?: z.ZodType;
  status: number;
}

const entries: DocEntry[] = [];

export function registerDoc(entry: DocEntry) {
  entries.push(entry);
}

type JsonSchema = Record<string, unknown> & { properties?: Record<string, unknown>; required?: string[] };

const toSchema = (s: z.ZodType): JsonSchema => {
  try {
    const js = z.toJSONSchema(s, { io: "input", unrepresentable: "any" }) as JsonSchema;
    delete js.$schema;
    return js;
  } catch {
    return { type: "object" };
  }
};

const toParameters = (s: z.ZodType | undefined, where: "query" | "path") => {
  if (!s) return [];
  const js = toSchema(s);
  const required = new Set(js.required ?? []);
  return Object.entries(js.properties ?? {}).map(([name, schema]) => ({
    name,
    in: where,
    required: where === "path" ? true : required.has(name),
    schema,
  }));
};

const envelope = {
  type: "object",
  properties: { success: { type: "boolean", const: true }, data: {}, meta: { $ref: "#/components/schemas/PageMeta" } },
  required: ["success", "data"],
};

export function buildOpenApi() {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const e of entries) {
    const oasPath = `/api/v1${e.path}`.replace(/:(\w+)/g, "{$1}").replace(/\/$/, "") || "/";
    paths[oasPath] ??= {};
    const op: Record<string, unknown> = {
      tags: [e.tag],
      summary: e.summary,
      description: e.roles === "public" ? "Public" : `Roles: ${e.roles.join(", ")}`,
      parameters: [...toParameters(e.params, "path"), ...toParameters(e.query, "query")],
      responses: {
        [e.status]: { description: "Success", content: { "application/json": { schema: envelope } } },
        400: { $ref: "#/components/responses/Error" },
        ...(e.roles === "public" ? {} : { 401: { $ref: "#/components/responses/Error" }, 403: { $ref: "#/components/responses/Error" } }),
      },
    };
    if (e.roles !== "public") op.security = [{ bearerAuth: [] }];
    if (e.body) op.requestBody = { required: true, content: { "application/json": { schema: toSchema(e.body) } } };
    paths[oasPath][e.method] = op;
  }
  return {
    openapi: "3.1.0",
    info: { title: "HRMS API", version: "1.0.0", description: "Multi-tenant HRMS REST API" },
    servers: [{ url: "/" }],
    paths: {
      "/health": { get: { tags: ["System"], summary: "Health check", responses: { 200: { description: "OK" } } } },
      ...paths,
    },
    components: {
      securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
      schemas: {
        PageMeta: {
          type: "object",
          properties: {
            page: { type: "integer" },
            pageSize: { type: "integer" },
            total: { type: "integer" },
            totalPages: { type: "integer" },
          },
        },
        Error: {
          type: "object",
          properties: {
            success: { type: "boolean", const: false },
            error: {
              type: "object",
              properties: { code: { type: "string" }, message: { type: "string" }, details: {} },
              required: ["code", "message"],
            },
          },
        },
      },
      responses: {
        Error: { description: "Error", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
      },
    },
  };
}
