/**
 * Builds the Postman collection from a live run.
 *
 *   npm run postman
 *
 * 1. Seeds a throwaway database (<MONGODB_URI db>_postman). Your dev data is not touched.
 * 2. Starts the API against it and runs every request in scripts/postman/requests.js.
 * 3. Saves each real response as a Postman example and fails if any registered route is missing.
 *
 * Output: postman/HRMS.postman_collection.json, postman/HRMS.local.postman_environment.json
 * and one collection per API module in postman/modules/.
 */
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const PASSWORD = "DemoPass123";
const ROOT = path.join(__dirname, "..", "..");
const OUT = path.join(ROOT, "postman");

// Point the app at a throwaway database before its config module loads.
const devUri = new URL(process.env.MONGODB_URI);
const dbName = `${devUri.pathname.replace(/^\//, "") || "hrms"}_postman`;
devUri.pathname = `/${dbName}`;
process.env.MONGODB_URI = devUri.toString();
process.env.LOG_LEVEL = "silent";
process.env.AUTH_RATE_LIMIT_MAX = "1000";

const mongoose = require("mongoose");
const { build } = require("./requests");

const ROLE_LABEL = { hrToken: "HR admin", managerToken: "Manager", employeeToken: "Employee", superAdminToken: "Platform admin" };
const API_PREFIX = "/api/v1";

function substitute(value, vars, ts) {
  if (typeof value === "string") {
    const whole = value.match(/^\{\{([\w$]+)\}\}$/);
    if (whole && whole[1] !== "$timestamp" && typeof vars[whole[1]] !== "string" && vars[whole[1]] !== undefined) return vars[whole[1]];
    return value.replace(/\{\{([\w$]+)\}\}/g, (_, k) => (k === "$timestamp" ? ts : vars[k] !== undefined ? String(vars[k]) : `{{${k}}}`));
  }
  if (Array.isArray(value)) return value.map((v) => substitute(v, vars, ts));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, substitute(v, vars, ts)]));
  return value;
}

/** Example bodies stay readable: hide tokens, trim long arrays. */
function tidy(value, depth = 0) {
  if (Array.isArray(value)) {
    const max = depth === 1 ? 5 : 10;
    return value.slice(0, max).map((v) => tidy(v, depth + 1));
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, /^(accessToken|refreshToken|resetToken)$/.test(k) && typeof v === "string" ? `${v.slice(0, 16)}…` : tidy(v, depth + 1)]),
    );
  }
  return value;
}

const STATUS_TEXT = { 200: "OK", 201: "Created", 400: "Bad Request", 401: "Unauthorized", 403: "Forbidden", 404: "Not Found", 409: "Conflict", 503: "Service Unavailable" };

function postmanUrl(spec) {
  const fullPath = spec.absolute ? spec.path : API_PREFIX + spec.path;
  const query = Object.entries(spec.query ?? {}).map(([key, value]) => ({ key, value: String(value) }));
  const qs = query.length ? `?${query.map((q) => `${q.key}=${q.value}`).join("&")}` : "";
  return { raw: `{{baseUrl}}${fullPath}${qs}`, host: ["{{baseUrl}}"], path: fullPath.split("/").filter(Boolean), ...(query.length ? { query } : {}) };
}

function postmanRequest(spec, overrides = {}) {
  const auth = "auth" in overrides ? overrides.auth : spec.auth;
  const body = "body" in overrides ? overrides.body : spec.body;
  const req = {
    method: spec.method,
    header: [{ key: "Accept", value: "application/json" }],
    url: postmanUrl({ ...spec, query: overrides.query ?? spec.query }),
    auth: auth ? { type: "bearer", bearer: [{ key: "token", value: `{{${auth}}}`, type: "string" }] } : { type: "noauth" },
  };
  if (body !== undefined) {
    req.header.push({ key: "Content-Type", value: "application/json" });
    req.body = { mode: "raw", raw: JSON.stringify(body, null, 2), options: { raw: { language: "json" } } };
  }
  return req;
}

function testScript(spec) {
  const lines = [`pm.test("Status is ${spec.status ?? 200}", () => pm.response.to.have.status(${spec.status ?? 200}));`];
  if (spec.capture) {
    lines.push("const json = pm.response.json();");
    for (const [name, expr] of Object.entries(spec.capture)) {
      lines.push(`try { const v = ${expr}; if (v !== undefined && v !== null) pm.collectionVariables.set(${JSON.stringify(name)}, v); } catch (e) { console.warn("Could not set ${name}", e); }`);
    }
  }
  return [{ listen: "test", script: { type: "text/javascript", exec: lines } }];
}

function describe(spec) {
  const who = spec.auth ? `Auth: ${ROLE_LABEL[spec.auth]} (\`{{${spec.auth}}}\`).` : "No authentication.";
  return [spec.description, who].filter(Boolean).join("\n\n");
}

async function main() {
  // 1. Fresh throwaway database with demo data.
  await mongoose.connect(process.env.MONGODB_URI);
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  const seed = spawnSync(process.execPath, [path.join(ROOT, "dist", "seed", "seed.js")], {
    env: { ...process.env, SEED_PASSWORD: PASSWORD },
    encoding: "utf8",
  });
  if (seed.status !== 0) throw new Error(`Seed failed:\n${seed.stdout}\n${seed.stderr}`);

  // 2. Start the API.
  const { connectDb, disconnectDb } = require(path.join(ROOT, "dist", "config", "db"));
  const { createApp } = require(path.join(ROOT, "dist", "app"));
  const { buildOpenApi } = require(path.join(ROOT, "dist", "docs", "registry"));
  await connectDb(process.env.MONGODB_URI);
  const server = createApp().listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;

  const vars = { password: PASSWORD, resetToken: "0".repeat(64) };
  const ts = String(Math.floor(Date.now() / 1000));
  const folders = build();
  const covered = new Set();
  let count = 0;

  const send = async (spec, overrides = {}) => {
    const auth = "auth" in overrides ? overrides.auth : spec.auth;
    const body = "body" in overrides ? overrides.body : spec.body;
    const query = substitute(overrides.query ?? spec.query ?? {}, vars, ts);
    const urlPath = substitute(spec.absolute ? spec.path : API_PREFIX + spec.path, vars, ts);
    const qs = new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)])).toString();
    const headers = { Accept: "application/json", Origin: "http://localhost:5173" };
    if (auth) headers.Authorization = `Bearer ${vars[auth]}`;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const res = await fetch(`${base}${urlPath}${qs ? `?${qs}` : ""}`, { method: spec.method, headers, body: body !== undefined ? JSON.stringify(substitute(body, vars, ts)) : undefined });
    return { status: res.status, json: await res.json().catch(() => null) };
  };

  const example = (spec, name, res, overrides = {}) => ({
    name,
    originalRequest: postmanRequest(spec, overrides),
    status: STATUS_TEXT[res.status] ?? String(res.status),
    code: res.status,
    _postman_previewlanguage: "json",
    header: [{ key: "Content-Type", value: "application/json; charset=utf-8" }],
    body: JSON.stringify(tidy(res.json), null, 2),
  });

  const collectionFolders = [];
  for (const folder of folders) {
    const items = [];
    for (const spec of folder.items) {
      const res = await send(spec);
      const expected = spec.status ?? 200;
      if (res.status !== expected) {
        throw new Error(`${folder.folder} / ${spec.name}: expected ${expected}, got ${res.status}\n${JSON.stringify(res.json, null, 2)}`);
      }
      for (const [name, expr] of Object.entries(spec.capture ?? {})) {
        const v = new Function("json", `return ${expr}`)(res.json);
        if (v === undefined || v === null) throw new Error(`${spec.name}: capture ${name} (${expr}) is empty`);
        vars[name] = v;
      }
      const examples = [example(spec, `${res.status} ${STATUS_TEXT[res.status] ?? ""}`.trim(), res)];
      for (const err of spec.errorExamples ?? []) {
        const overrides = Object.fromEntries(["auth", "body", "query"].filter((k) => k in err).map((k) => [k, err[k]]));
        const r = await send(spec, overrides);
        const want = Number(err.name.slice(0, 3));
        if (r.status !== want) throw new Error(`${spec.name} / ${err.name}: expected ${want}, got ${r.status} ${JSON.stringify(r.json)}`);
        examples.push(example(spec, err.name, r, overrides));
      }
      covered.add(`${spec.method} ${(spec.absolute ? spec.path : API_PREFIX + spec.path).replace(/\{\{[^}]+\}\}/g, "{id}")}`);
      count++;
      items.push({
        name: spec.name,
        event: testScript(spec),
        request: { ...postmanRequest(spec), description: describe(spec) },
        response: examples,
      });
    }
    collectionFolders.push({ name: folder.folder, description: folder.description, item: items });
  }

  // 3. Every registered route must appear in the collection.
  const registered = [];
  for (const [p, ops] of Object.entries(buildOpenApi().paths)) for (const m of Object.keys(ops)) registered.push(`${m.toUpperCase()} ${p}`);
  const missing = registered.filter((r) => !covered.has(r));
  if (missing.length) throw new Error(`Routes missing from the collection:\n  ${missing.join("\n  ")}`);

  server.close();
  await disconnectDb();

  const variables = [
    { key: "baseUrl", value: "http://localhost:4000" },
    { key: "password", value: PASSWORD },
    { key: "resetToken", value: "" },
  ];
  const info = (name, description) => ({
    name,
    description,
    schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
  });
  const intro = [
    "REST API of the HRMS backend. Every response uses the envelope `{ success, data, meta? }` or `{ success: false, error: { code, message, details? } }`.",
    "",
    "**Run order:** start with the *Auth* folder. Its login requests store `hrToken`, `managerToken`, `employeeToken` and `superAdminToken`. Requests that create records store their ids (for example `newEmployeeId`) for the requests after them, so *Run collection* works top to bottom.",
    "",
    "**Setup:** start the API (`npm run dev` in `backend/`), seed it (`npm run seed`), set `password` to the seed password and `baseUrl` if the API is not on `http://localhost:4000`.",
    "",
    "Examples are real responses recorded against freshly seeded data. Tokens are shortened and long arrays trimmed. Interactive docs: `{{baseUrl}}/api/docs`.",
  ].join("\n");

  fs.mkdirSync(path.join(OUT, "modules"), { recursive: true });
  const write = (file, data) => fs.writeFileSync(path.join(OUT, file), JSON.stringify(data, null, 2) + "\n");

  write("HRMS.postman_collection.json", { info: info("HRMS API", intro), item: collectionFolders, variable: variables });
  write("HRMS.local.postman_environment.json", {
    name: "HRMS local",
    values: [
      { key: "baseUrl", value: "http://localhost:4000", type: "default", enabled: true },
      { key: "password", value: PASSWORD, type: "secret", enabled: true },
    ],
    _postman_variable_scope: "environment",
  });

  // One importable collection per API module. Each starts with the sign-in requests it needs.
  const authFolder = collectionFolders.find((f) => f.name === "Auth");
  const logins = { ...authFolder, name: "0. Sign in", description: "Run these first; they store the role tokens.", item: authFolder.item.filter((i) => i.name.startsWith("Login (")) };
  const prerequisites = {
    Subscriptions: ["Companies"],
    Employees: ["Departments & designations"],
    "Departments & designations": [],
    Documents: [],
    Payroll: [],
  };
  const files = [];
  for (const f of collectionFolders) {
    const slug = f.name.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const needs = (prerequisites[f.name] ?? []).map((n) => collectionFolders.find((x) => x.name === n)).filter(Boolean);
    const item = f.name === "Auth" || f.name === "System" ? [f] : [logins, ...needs.map((n) => ({ ...n, name: `Setup: ${n.name}` })), f];
    const file = `modules/HRMS-${slug}.postman_collection.json`;
    write(file, { info: info(`HRMS API · ${f.name}`, `${f.description ?? ""}\n\n${intro}`.trim()), item, variable: variables });
    files.push(file);
  }

  console.log(`Wrote ${count} requests in ${collectionFolders.length} folders, covering all ${registered.length} routes.`);
  console.log(`  postman/HRMS.postman_collection.json\n  postman/HRMS.local.postman_environment.json`);
  for (const f of files) console.log(`  postman/${f}`);
  process.exit(0);
}

main().catch(async (err) => {
  console.error(err.message ?? err);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
