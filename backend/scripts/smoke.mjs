// End-to-end smoke test against a running API seeded with `npm run seed`.
// Exercises the calls each frontend page makes, per role, with the browser's Origin header.
// Usage: node scripts/smoke.mjs [baseUrl] [password]
const BASE = process.argv[2] ?? "http://localhost:4000/api/v1";
const PASSWORD = process.argv[3] ?? process.env.SEED_PASSWORD;
const ORIGIN = "http://localhost:5173";
if (!PASSWORD) throw new Error("Pass the seed password as the 2nd argument or SEED_PASSWORD");

let failures = 0;
const month = new Date().toISOString().slice(0, 7);
const year = new Date().getFullYear();

async function call(token, method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { Origin: ORIGIN, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json, cors: res.headers.get("access-control-allow-origin") };
}

async function check(label, token, method, path, expect = 200, body) {
  const r = await call(token, method, path, body);
  const ok = r.status === expect && r.cors === ORIGIN;
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${label.padEnd(10)} ${method.padEnd(5)} ${path} -> ${r.status}${ok ? "" : ` ${JSON.stringify(r.json?.error ?? r.json).slice(0, 160)}`}`);
  return r.json?.data;
}

async function login(email) {
  const r = await call(null, "POST", "/auth/login", { email, password: PASSWORD });
  if (r.status !== 200) throw new Error(`login failed for ${email}: ${JSON.stringify(r.json)}`);
  return r.json.data;
}

const common = (role) => [
  ["GET", "/auth/me"],
  ["GET", "/dashboard/me"],
  ["GET", "/attendance/today"],
  ["GET", `/attendance/monthly?month=${month}`],
  ["GET", "/leave/balances"],
  ["GET", "/leave/types?isActive=true&pageSize=100&sortBy=name&sortOrder=asc"],
  ["GET", "/leave/requests?page=1&pageSize=20&sortBy=startDate&sortOrder=desc"],
  ["GET", `/wfh/summary?month=${month}`],
  ["GET", "/wfh?page=1&pageSize=20&sortBy=startDate&sortOrder=desc"],
  ["GET", `/regularization/summary?month=${month}`],
  ["GET", `/regularization/eligible?month=${month}`],
  ["GET", "/regularization?page=1&pageSize=20&sortBy=date&sortOrder=desc"],
  ["GET", `/holidays?year=${year}&pageSize=100&sortBy=date&sortOrder=asc`],
  ["GET", `/payroll/payslips?page=1&pageSize=20&sortBy=year&sortOrder=desc&year=${year}`],
  ["GET", "/documents/folders?pageSize=100&sortBy=name&sortOrder=asc"],
  ["GET", "/employees/me"],
  ["GET", "/settings/policies"],
].map(([m, p]) => [role, m, p]);

const hr = await login("hana@acme.local");
const mgr = await login("manoj@acme.local");
const emp = await login("esha@acme.local");
const sa = await login("superadmin@hrms.local");

for (const [label, t] of [["EMPLOYEE", emp], ["MANAGER", mgr], ["HR", hr]]) {
  for (const [, m, p] of common(label)) await check(label, t.accessToken, m, p);
}

for (const [label, t] of [["MANAGER", mgr], ["HR", hr]]) {
  for (const p of [
    "/dashboard/stats",
    `/attendance/summary?month=${month}`,
    "/attendance/daily?category=all&page=1&pageSize=20",
    "/employees?page=1&pageSize=20&sortBy=firstName&sortOrder=asc&status=ACTIVE",
    `/employees/${emp.user.employeeId}`,
    `/employees/${emp.user.employeeId}/reports`,
    `/employees/${emp.user.employeeId}/documents`,
    `/leave/balances?employeeId=${emp.user.employeeId}`,
    "/leave/requests?page=1&pageSize=20&sortBy=createdAt&sortOrder=asc&status=PENDING&actionable=true",
    "/wfh?page=1&pageSize=20&sortBy=createdAt&sortOrder=asc&status=PENDING&actionable=true",
    "/regularization?page=1&pageSize=20&sortBy=createdAt&sortOrder=asc&status=PENDING&actionable=true",
    "/departments?pageSize=100&sortBy=name&sortOrder=asc",
  ])
    await check(label, t.accessToken, "GET", p);
}

for (const p of [
  "/designations?page=1&pageSize=20&sortBy=name&sortOrder=asc",
  "/settings",
  "/companies/me",
  "/subscriptions/me?pageSize=50&sortBy=startDate&sortOrder=desc",
  "/subscriptions/plans?pageSize=50&sortBy=price&sortOrder=asc",
  "/salary/components?kind=EARNING&page=1&pageSize=50&sortBy=name&sortOrder=asc",
  "/salary/templates?page=1&pageSize=20&sortBy=name&sortOrder=asc",
  `/payroll/summary?year=${year}`,
  "/employees?pageSize=1&hasSalaryTemplate=false&status=ACTIVE",
  "/documents/trash",
])
  await check("HR", hr.accessToken, "GET", p);

const templates = await check("HR", hr.accessToken, "GET", "/salary/templates?pageSize=1");
if (templates?.[0]) await check("HR", hr.accessToken, "GET", `/salary/templates/${templates[0].id}`);

for (const p of [
  "/dashboard/platform",
  "/companies?page=1&pageSize=20&sortBy=createdAt&sortOrder=desc",
  "/subscriptions?page=1&pageSize=20&sortBy=endDate&sortOrder=asc",
  "/subscriptions/plans?pageSize=50&sortBy=price&sortOrder=asc",
])
  await check("SUPER", sa.accessToken, "GET", p);

// Role boundaries the UI relies on.
await check("EMPLOYEE", emp.accessToken, "GET", "/dashboard/stats", 403);
await check("EMPLOYEE", emp.accessToken, "GET", "/employees", 403);
await check("MANAGER", mgr.accessToken, "GET", "/salary/templates", 403);
await check("HR", hr.accessToken, "GET", "/companies", 403);

console.log(failures ? `\n${failures} check(s) failed` : "\nAll smoke checks passed.");
process.exit(failures ? 1 : 0);
