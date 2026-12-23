# Design

## Repository layout

```
/
├─ .gitignore, README.md        (new, root)
├─ frontend/                    (all existing code, moved with git mv)
│  ├─ src/
│  │  ├─ lib/api.ts, lib/auth.ts
│  │  ├─ design-system/         tokens.css, components/*, ThemeProvider
│  │  ├─ layouts/AppShell.tsx   (Sidebar + Topbar)
│  │  ├─ pages/                 Login, Dashboard, Employees, EmployeeProfile,
│  │  │                         Departments, Attendance, Leave, Payroll, Settings
│  │  └─ (existing Components/, Layouts/, App.jsx ... untouched logic)
│  └─ .env.example              VITE_API_BASE_URL, VITE_LEGACY_API_URL
└─ backend/
   ├─ seed/seed.ts
   ├─ src/ (layout from the brief)
   ├─ Dockerfile, docker-compose.yml, .env.example
   └─ jest.config.ts, tsconfig.json
```

## Restructure mechanics

1. Commit current working tree as baseline (the files are untracked, so `git mv` would fail otherwise).
2. `git mv` each root item (`src`, `public`, `index.html`, `package*.json`, `vite.config.js`, `tailwind.config.js`, `eslint.config.js`, `ProtectedRoute.jsx`, `.gitignore`, `README.md`) into `frontend/`. Root `.gitignore`/`README.md` are then created fresh.
3. `ProtectedRoute.jsx` stays at `frontend/ProtectedRoute.jsx` so `../ProtectedRoute` in `src/App.jsx` still resolves. No code edit needed. (Moving it into `src/` would be a cleaner layout but is an unrequested change.)
4. `src/config.jsx` reads `import.meta.env.VITE_LEGACY_API_URL`, falling back to the current URL, so behavior is unchanged.
5. Verify: `npm ci && npm run build`, start dev server and fetch `/`.

## Frontend

- **Tokens**: CSS variables in `tokens.css` (`--color-bg`, `--color-surface`, `--color-text`, `--color-primary`, spacing scale, type scale), `:root` for light and `.dark` for dark. Tailwind `theme.extend.colors` maps to the variables. Primary/text pairs chosen for >= 4.5:1 contrast and checked with a script.
- **Components**: plain React + Tailwind, no UI library. Modal uses native `<dialog>` for focus trap and Escape. Select is a labelled native `<select>`. Table supports sortable headers (`aria-sort`) and a responsive card fallback at < 640px.
- **Shell**: `AppShell` with collapsible Sidebar (icon-only collapsed, off-canvas drawer on mobile), skip-to-content link, Topbar with search and profile menu (keyboard operable).
- **Routing**: new pages mounted under `/app/*` behind `ProtectedRoute` with new-backend auth; legacy routes unchanged.
- **API client** (`lib/api.ts`): `fetch` wrapper (no new dependency), typed endpoint functions and response types mirroring the backend envelope, bearer token injection, single-flight refresh on 401, typed `ApiError`. Base URL from `import.meta.env.VITE_API_BASE_URL`; throws at startup if missing.
- **Data flow**: per-page hooks (`useEffect` + state) with loading/empty/error states; no state library.

## Backend

### Architecture
Express app factory in `app.ts` (testable without listening); `server.ts` listens and handles shutdown. Each module: `*.routes.ts` -> `*.controller.ts` (HTTP only) -> `*.service.ts` (logic + Mongoose) with `*.schema.ts` (Zod) and `*.test.ts`. A `validate({body,query,params})` middleware parses with Zod and replaces `req.*` with parsed values.

### Cross-cutting
- `config/env.ts`: Zod-parsed env, process exits with a clear message on failure.
- `middleware/`: `requestLogger` (pino-http style via Pino, request id), `authenticate` (verify access JWT, load role), `requireRole(...roles)`, `requireSelfOrRole` for employee-owned resources, `errorHandler` (AppError, ZodError, Mongoose validation, cast and duplicate-key (11000) errors -> envelope), `rateLimiter` (auth routes).
- `utils/`: `AppError`, `asyncHandler`, `paginate` (page, pageSize<=100, sort whitelist -> `meta {page,pageSize,total,totalPages}`).

### Data model (Mongoose collections)
`User(id, email unique, passwordHash, role, employeeId? unique, isActive)`, `RefreshToken(id, userId, tokenHash, expiresAt, revokedAt)`, `PasswordResetToken(id, userId, tokenHash, expiresAt, usedAt)`, `Department`, `Designation(departmentId)`, `Employee(code unique, names, dob, joinDate, departmentId, designationId, managerId self-ref, deletedAt)`, `EmployeeDocument`, `Attendance(employeeId, date, checkIn, checkOut, status; unique(employeeId,date))`, `LeaveType`, `LeaveBalance(employeeId, leaveTypeId, year, allocated, used; unique)`, `LeaveRequest(employeeId, leaveTypeId, startDate, endDate, days, status, decidedById, reason)`, `SalaryStructure(employeeId, basic, allowances, deductions, effectiveFrom)`, `Payslip(employeeId, month, year, gross, deductions, net; unique(employeeId,month,year))`, `Holiday(date, name)`. Core tables carry `createdAt`, `updatedAt`, `createdBy`. Relations are ObjectId refs (no joins; services use `populate` or aggregation where needed). Entities are Mongoose schemas with `timestamps: true`. Indexes: refs used in queries, unique `Attendance{employeeId,date}`, `LeaveRequest{status}`, `LeaveRequest{employeeId,status}`, `Employee{departmentId}`, `Employee{deletedAt}`, unique `Employee{code}` and `User{email}`; TTL index on token expiry. Multi-document transactions are avoided (they need a replica set); leave approval updates balance with an atomic conditional `findOneAndUpdate`.

### Auth
Access JWT (15 min) + refresh JWT (7 days). Refresh tokens are stored as SHA-256 hashes and rotated on use; reuse of a revoked token revokes the user's tokens. Logout revokes. Forgot-password creates a hashed single-use token; with no mail library allowed, the reset token is logged (dev) and returned only when `NODE_ENV=test`. Responses never reveal whether an email exists.

### RBAC matrix (summary)
SUPER_ADMIN, HR: full access. MANAGER: read employees in own reporting tree, approve/reject leave for direct reports, view their attendance. EMPLOYEE: read/update only own profile (limited fields), own attendance, apply for and view own leave, own payslips. Holidays and departments are readable by all authenticated users, writable by HR and above.

### Endpoints (all under `/api/v1`)
`/auth/{login,refresh,logout,forgot-password,reset-password}`, `/users`, `/employees` (+ `/:id`, `/:id/documents`, `/:id/reports`), `/departments`, `/designations`, `/attendance/{check-in,check-out,daily,monthly}`, `/leave/{types,balances,requests,requests/:id/{approve,reject}}`, `/payroll/{structures,payslips,payslips/generate}`, `/holidays`, `/dashboard/stats`, plus `/health` (unversioned) and `/api/docs`.

### Testing
Jest + Supertest against `createApp()` and a real MongoDB (`MONGODB_URI_TEST`), indexes synced in global setup, collections cleared between suites. Each module: happy path, validation failure (400), unauthorized (401/403).

### Delivery
Multi-stage Dockerfile (build, then prod deps only). Compose: `mongo` with healthcheck, `api` depends on healthy mongo.

## Risks
- Legacy and new auth coexisting (Q4) may confuse users until unified.
- Dashboard "upcoming birthdays" requires `dob` on Employee (included).
- Payroll is a simple model (basic + allowances - deductions); no tax logic.
