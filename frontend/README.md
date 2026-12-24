# HRMS frontend

React 19 + Vite + TypeScript + Tailwind. See the root `README.md` for setup.

## Structure

```
src/
  design-system/  tokens.css (color/spacing/type tokens, light + dark) and components:
                  Button, Input/Field/Textarea/Checkbox, Select, Table, Modal/ConfirmDialog,
                  Card/StatCard/PageHeader, Badge/StatusBadge, Toast, Sidebar, Topbar,
                  EmptyState/ErrorState, Skeleton/Spinner, Tabs, Pagination, Avatar
  layout/         AppShell (collapsible sidebar, top bar with search + profile menu), nav per role
  lib/            api.ts (single typed client), auth.tsx, theme.tsx, hooks, useList, format
  pages/          auth, dashboard, employees, Departments, attendance, leave (+ Approvals),
                  Holidays, payroll (Payroll, SalarySetup, MyPayslips, PayslipView), Documents,
                  Profile, settings, platform (Companies, Plans)
```

## Conventions

- Every form control is wrapped in `<Field label=…>`, which wires the label, hint and error (`aria-describedby`, `aria-invalid`).
- Tables render as stacked cards below 640px, so nothing scrolls sideways on phones.
- Status is always shown as text (`StatusBadge`), never by color alone.
- Old URLs (`/companyAdmin/*`, `/employee/*`, `/SignIn`, …) redirect to their new pages.
