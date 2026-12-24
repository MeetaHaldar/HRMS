# HRMS

Multi-tenant HR management system: employees, departments, attendance, leave, WFH, regularization, documents, salary setup and payroll.

| Folder | What | Stack |
|---|---|---|
| `frontend/` | Web app | React 19, Vite 6, TypeScript, Tailwind 3, react-router 7 |
| `backend/` | REST API under `/api/v1` | Node 20, TypeScript, Express 4, MongoDB (Mongoose 8), Zod, JWT, Pino, Jest + Supertest |

Specs: `.kiro/specs/hrms-monorepo/` (requirements, design, tasks).

## Prerequisites

- Node.js 20+
- Docker (for MongoDB and the containerised API)

## Run everything locally

```powershell
# 1. Backend (API + MongoDB)
cd backend
copy .env.example .env        # then fill JWT_ACCESS_SECRET and JWT_REFRESH_SECRET (32+ chars each)
docker compose up -d mongo    # MongoDB on localhost:27017
npm ci
npm run seed                  # demo company and accounts; prints the password
npm run dev                   # API on http://localhost:4000

# 2. Frontend (new terminal)
cd frontend
copy .env.example .env        # VITE_API_BASE_URL=http://localhost:4000/api/v1
npm ci
npm run dev                   # http://localhost:5173
```

Demo accounts created by the seed (all share the printed password, or `SEED_PASSWORD` if you set it):

| Email | Role |
|---|---|
| `superadmin@hrms.local` | Platform admin (companies, plans) |
| `hana@acme.local` | HR admin of Acme Corp |
| `manoj@acme.local` | Manager (3 direct reports) |
| `esha@acme.local` | Employee |

## Backend

| Command | What it does |
|---|---|
| `npm run dev` | Build and start the API with `.env` |
| `npm run build` / `npm start` | Compile to `dist/` / run the compiled API |
| `npm test` | 59 integration tests (needs MongoDB at `MONGODB_URI_TEST`, default `mongodb://127.0.0.1:27017/hrms_test`) |
| `npm run typecheck` | TypeScript check |
| `npm run seed` | Idempotent demo data (refuses to run in production) |
| `node scripts/smoke.mjs <baseUrl> <password>` | 95 end-to-end checks against a running, seeded API |

- API docs: `http://localhost:4000/api/docs` (Swagger UI), raw spec at `/api/docs.json`.
- Postman: import `backend/postman/HRMS.postman_collection.json` (all 118 endpoints, with recorded example responses) and `HRMS.local.postman_environment.json`. Run the *Auth* folder first; it stores the role tokens. One collection per API module is in `backend/postman/modules/`. Regenerate after API changes with `npm run postman`. It uses a throwaway `<db>_postman` database and fails if any route is missing.
- Health: `GET /health` returns 200 when MongoDB is reachable, 503 otherwise.
- Full stack in containers: `cd backend; docker compose up --build` (API on `PORT`, default 4000).

## Frontend

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Typecheck and production build into `frontend/dist` |
| `npm run typecheck` / `npm run lint` | TypeScript / ESLint |
| `npm run check:contrast` | Verifies WCAG AA contrast for every design-token pair, light and dark |

All API calls go through `frontend/src/lib/api.ts`, which reads `VITE_API_BASE_URL`.

## Secrets

Only `.env.example` files are committed. `.env` files are gitignored at the root.
