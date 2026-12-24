# Tasks

Each task ends with one conventional commit. Run in order.

## Phase 1: Restructure
- [ ] 1. Commit existing working tree as baseline (`chore: import existing frontend as baseline`). Record baseline `npm run lint` result.
- [ ] 2. Create `frontend/`, `git mv` all app files into it; verify `ProtectedRoute` import; make `config.jsx` read `VITE_LEGACY_API_URL`; add `frontend/.env.example`. (`refactor: move app into frontend/`)
- [ ] 3. Add root `README.md` and `.gitignore` (`chore: add root readme and gitignore`).
- [ ] 4. **Gate**: `npm ci`, `npm run build`, dev server responds. Fix anything the move broke. (`fix: repair paths after move` if needed)

## Phase 2: Backend (done before the frontend so the UI integrates with a real API)
- [ ] 5. Scaffold `backend/`: package.json, tsconfig, jest config, eslint-free minimal scripts, `config/env.ts`, utils, middleware, `app.ts`, `server.ts`, `/health`. (`feat(backend): scaffold express app`)
- [ ] 6. Mongoose models, index setup, seed script (admin, HR, manager, employees, leave types, holidays). (`feat(backend): add mongoose models and seed`)
- [ ] 7. Docker: Dockerfile, docker-compose.yml, `.env.example`; start MongoDB. (`feat(backend): add docker setup`)
- [ ] 8. `auth` module + tests. 
- [ ] 9. `users` module + tests.
- [ ] 10. `departments` module (incl. designations) + tests.
- [ ] 11. `employees` module (CRUD, soft delete, documents, hierarchy) + tests.
- [ ] 12. `holidays` module + tests.
- [ ] 13. `attendance` module + tests.
- [ ] 14. `leave` module + tests.
- [ ] 15. `payroll` module + tests.
- [ ] 16. `dashboard` module + tests.
- [ ] 17. OpenAPI spec at `/api/docs`. 
- [ ] 18. **Gate**: full `npm test` green, `docker compose up` healthy, `/health` OK. (Tasks 8-17 each commit as `feat(backend): <module> module`.)

## Phase 3: Frontend redesign
- [ ] 19. Add TypeScript support (pending Q2), tokens, ThemeProvider, Tailwind mapping. (`feat(frontend): design tokens and theming`)
- [ ] 20. Components: Button, Input, Select, Card, Badge, Skeleton, EmptyState, Toast. (`feat(frontend): core components`)
- [ ] 21. Components: Table, Modal, Sidebar, Topbar, AppShell. (`feat(frontend): table, modal and app shell`)
- [ ] 22. `lib/api.ts` typed client + auth storage + env check. (`feat(frontend): typed api client`)
- [ ] 23. Login page + new-backend route guard. 
- [ ] 24. Dashboard page.
- [ ] 25. Employees list + profile pages.
- [ ] 26. Departments page.
- [ ] 27. Attendance page.
- [ ] 28. Leave page.
- [ ] 29. Payroll page.
- [ ] 30. Settings page (theme, profile, password).
- [ ] 31. Accessibility pass: contrast script for both themes, keyboard walkthrough, label audit; responsive check at 360px. (`fix(frontend): accessibility and responsive fixes`)
- [ ] 32. **Gate**: `npm run build` clean, lint no worse than baseline, manual run against the local backend.

## Phase 4: Wrap-up
- [ ] 33. Update root README with final run instructions. (`docs: finalize readme`)
- [ ] 34. Final summary: moved, changed, how to run, unfinished.

(Tasks 23-30 each commit as `feat(frontend): <page> page`.)

## Revision 3 additions
- [ ] R1. Backend: `companies` + tenant scoping helper (`companyId` on all tenant models, scoped query middleware). Applies to tasks 8-16.
- [ ] R2. Backend modules: subscriptions, documents, wfh, regularization, shifts, salary (components/templates/pay schedule/tax), company-settings, each with tests including tenant isolation.
- [ ] R3. Frontend: redesign all remaining pages (super admin, company admin, employee/manager) on the design system, migrate every axios call to `lib/api.ts`, remove legacy API config.
- [ ] R4. Milestone reports after Phase 1 and Phase 2.

## Status (final)

- [x] Phase 1: baseline commit, `git mv` into `frontend/`, root README and .gitignore, install, build and dev-server checks.
- [x] Phase 2: backend with 17 route modules (auth, users, companies, subscriptions, departments/designations, employees, holidays, settings, attendance, leave, wfh, regularization, salary, payroll, documents, dashboard). 59 integration tests pass, the OpenAPI spec is served, and the Docker image builds and runs healthy under compose.
- [x] Phase 3: design system, typed `lib/api.ts`, app shell, and every page redesigned on the new API. Legacy UI and its dependencies removed.
- [x] Phase 4: accessibility checks (field-label audit, contrast script, keyboard patterns), docs, 95-check end-to-end smoke test.

Deviations from the original plan:
- Prisma/PostgreSQL was replaced by Mongoose/MongoDB at the user's request. `seed/` replaces `prisma/`.
- File uploads are out of scope: documents store metadata and a URL (Q6).
- The legacy public landing page (`Home.jsx`) and its contact form were dropped. The new backend has no contact endpoint, and `/` now redirects to the app.
- ESLint checks only JS config/scripts. TypeScript is checked by `tsc`, because adding typescript-eslint is a new dependency that needs approval.
