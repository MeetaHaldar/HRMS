# Requirements: HRMS Monorepo, Frontend Redesign, New Backend API

## Current state (verified)

- Only `.gitignore` and `README.md` are tracked (one commit, "Initial commit"). Every other file (`src/`, `package.json`, `vite.config.js`, `tailwind.config.js`, `eslint.config.js`, `index.html`, `ProtectedRoute.jsx`, `public/`) is **untracked**. `.gitignore` and `README.md` have uncommitted edits.
- Frontend: React 19 + Vite 6 + Tailwind 3 + react-router-dom 7, **plain JavaScript (JSX)**, about 99 components, three role areas (`superAdmin`, `systemAdmin` = company admin, `employee`/manager).
- The frontend calls an existing remote API (`src/config.jsx` -> `https://atd.infosware-test.in/`) through axios in many components. That API is multi-tenant (companies, subscriptions) and includes features the requested backend has no module for (documents, WFH, regularization, salary templates, tax details).
- `ProtectedRoute.jsx` sits at the repo root and is imported from `src/App.jsx` as `../ProtectedRoute`. This path breaks when files move.
- No CI workflow, no `.env` files, no tsconfig, no tests exist.

## Decisions needed before implementation (my proposed defaults)

| # | Question | Proposed default |
|---|----------|------------------|
| Q1 | `git mv` only works on tracked files. | First commit the existing files as a baseline (`chore: import existing frontend`), then `git mv` into `/frontend`. File history starts at that baseline commit, since none exists today. |
| Q2 | `api.ts` needs TypeScript, but the frontend is JS. | Add `typescript` as a frontend devDependency, with `allowJs`. New design-system code and `lib/api.ts` are TS; untouched legacy files stay JS. **Needs your OK**, since it is a library outside your list. |
| Q3 (superseded by Rev 3) | The new backend is single-tenant and lacks several features the current app uses. "Don't change API contracts" conflicts with "use the new backend". | The 8 redesigned pages use the new backend via `lib/api.ts`. All other existing pages keep working unchanged against the legacy API, whose URL moves to `VITE_LEGACY_API_URL`. Redesigned pages and legacy pages are both routed. |
| Q4 | Roles differ: frontend has `superAdmin/systemAdmin/employee/manager`, backend has `SUPER_ADMIN/HR/MANAGER/EMPLOYEE`. | Map in one place in the frontend (`systemAdmin` -> HR). Legacy login stays for legacy pages; the new Login page authenticates against the new backend. **Needs your decision** if you want one login for both. |
| Q5 | Backend tests need a database. | Tests run against a MongoDB container (docker-compose `mongo` service) using a separate test database via `MONGODB_URI_TEST`. Docker is confirmed installed. |
| Q7 | You named MongoDB instead of PostgreSQL + Prisma. | Use MongoDB with **Mongoose** (the standard ODM). Mongoose is a library outside your original list, so this is flagged for your OK. Everything else in the stack stays (Node 20, TS, Express, Zod, JWT, Pino, Jest + Supertest). |
| Q6 | Backend scope is large. | Implement exactly the modules listed; "documents" for employees means metadata records (name, type, URL), not file upload storage. |

## 1. Restructure

1.1 Top-level `/frontend` and `/backend` exist.
1.2 All existing application files are moved into `/frontend` with `git mv`; no business logic changed.
1.3 Imports, configs (vite, eslint, tailwind, package.json scripts), env references are fixed. `ProtectedRoute.jsx` import is corrected. No CI workflow exists, so none is fixed; I will add none unless you ask.
1.4 Root `README.md` (how to run each app) and root `.gitignore` exist.
1.5 Gate: `npm ci`, `npm run build`, `npm run dev` start cleanly in `/frontend`. Pre-existing lint errors are recorded as a baseline and not counted as regressions.

## 2. Frontend redesign

2.1 Design tokens (color, spacing, typography) as CSS variables wired into Tailwind; light and dark mode with a persisted toggle and `prefers-color-scheme` default.
2.2 Reusable components: Button, Input, Select, Table, Modal, Card, Badge, Toast, Sidebar, Topbar, EmptyState, Skeleton.
2.3 Layout: collapsible sidebar, top bar with search and profile menu, responsive from 360px to desktop.
2.4 Redesigned pages: Login, Dashboard (headcount, attendance today, pending leaves, upcoming birthdays), Employees (list + profile), Departments, Attendance, Leave, Payroll, Settings.
2.5 Accessibility: semantic HTML, keyboard navigation, visible focus, WCAG AA contrast (checked for both themes), a label on every form field, focus trap and Escape in Modal, `aria-live` Toasts.
2.6 Single typed API client `src/lib/api.ts`; base URL from `VITE_API_BASE_URL`; no hard-coded data on redesigned pages; loading, empty and error states on each.
2.7 Existing routing framework (react-router) and existing routes keep working.

## 3. Backend

3.1 Stack: Node 20, TypeScript, Express, MongoDB, Zod, JWT (access + refresh), Pino, Jest + Supertest, plus mongoose, helmet, cors, bcrypt, express-rate-limit, swagger-ui-express (needed to meet the stated rules; no other libraries).
3.2 Layout exactly as specified (config, middleware, modules/{auth,users,employees,departments,attendance,leave,payroll,holidays,dashboard}, utils, app.ts, server.ts). `prisma/` is replaced by a `seed/` script; each module holds its Mongoose model.
3.3 REST under `/api/v1`; response envelope `{ success, data, meta? }` or `{ success:false, error:{ code, message, details? } }`.
3.4 Zod validation on every body, query and param.
3.5 Page-based pagination, filtering and sorting on all list endpoints.
3.6 RBAC on every route; EMPLOYEE can read and update only their own records.
3.7 bcrypt hashing, helmet, CORS allowlist from env, rate limit on auth routes.
3.8 Soft delete for employees; `createdAt`, `updatedAt`, `createdBy` on core tables.
3.9 Mongoose indexes on referenced ids and on frequently filtered fields: unique `{employeeId, date}` for attendance, `status` for leave.
3.10 Stateless; refresh tokens stored hashed in MongoDB (revocable); `GET /health`.
3.11 OpenAPI served at `/api/docs`.
3.12 `.env.example`, `Dockerfile`, `docker-compose.yml` (api + mongo), env validation that fails fast.
3.13 Tests: per module at least a happy path, a validation failure, and an unauthorized attempt. All pass.

## Constraints

- No libraries beyond the stack (and those named in 3.1, plus TypeScript for the frontend pending Q2).
- No secrets committed; `.env.example` only.
- One conventional-commit per completed task.
- Final summary: what moved, what changed, how to run both apps, what is unfinished.

## Revision 3 (approved scope: option B)

- R3.1 **Redesign every page** of the existing app (super admin, company admin, employee/manager areas), not only the 8 listed. All use the new design system.
- R3.2 **All API calls go to the new backend** through `src/lib/api.ts`. The legacy API and `VITE_LEGACY_API_URL` are removed once every page is migrated.
- R3.3 **Multi-tenant backend**: a `Company` collection; every tenant-owned document has `companyId`; every query is scoped by the caller's `companyId`. SUPER_ADMIN is a platform role that manages companies and subscription plans and is the only role without a company scope.
- R3.4 Additional backend modules beyond the original 9: `companies`, `subscriptions` (plans, company subscriptions), `documents` (folders, files metadata, trash/restore/move), `wfh`, `regularization`, `shifts`, `salary` (components, templates, pay schedule, tax details), `company-settings` (profile). Existing modules remain, scoped by company.
- R3.5 Tenant isolation is tested: a user of company A cannot read or write company B data (one test per module).
- R3.6 Endpoint shapes for the new modules are inferred from how existing components use the legacy API; deviations are listed in the final summary.
- R3.7 Role mapping: `superAdmin` -> SUPER_ADMIN, `systemAdmin` -> HR (company admin), `manager` -> MANAGER, `employee` -> EMPLOYEE. New Login authenticates against the new backend only.
- R3.8 Documents are metadata only (no file storage), as in Q6.
- R3.9 Milestone review: I will report after the restructure and after the backend, then continue unless you object.
