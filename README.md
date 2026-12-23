# HRMS

Monorepo with two apps:

| Folder | What | Stack |
|---|---|---|
| `frontend/` | HR web app | React 19, Vite, Tailwind, react-router |
| `backend/` | REST API (`/api/v1`) | Node 20, TypeScript, Express, MongoDB (Mongoose), Zod, JWT |

## Run the frontend

```powershell
cd frontend
copy .env.example .env      # set VITE_API_BASE_URL
npm ci
npm run dev                 # http://localhost:5173
npm run build               # production build into frontend/dist
```

## Run the backend

Backend instructions are added once `backend/` exists (see `.kiro/specs/hrms-monorepo/`).

## Secrets

Never commit `.env` files. Use the `.env.example` files as templates.
