import { Building2, ShieldCheck, UserRound, UsersRound } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Demo sign-in shortcuts. Shown only when VITE_DEMO_LOGIN=true, so a production
 * build (where the variable is unset) never exposes credentials.
 * The accounts come from `npm run seed` in the backend.
 */
export const DEMO_ENABLED = import.meta.env.VITE_DEMO_LOGIN === "true";
export const DEMO_PASSWORD = (import.meta.env.VITE_DEMO_PASSWORD as string | undefined) || "DemoPass123";

interface DemoAccount {
  role: string;
  description: string;
  email: string;
  icon: ReactNode;
}

const ACCOUNTS: DemoAccount[] = [
  { role: "HR admin", description: "Employees, payroll, settings", email: "hana@acme.local", icon: <ShieldCheck className="h-4 w-4" /> },
  { role: "Manager", description: "Team, approvals", email: "manoj@acme.local", icon: <UsersRound className="h-4 w-4" /> },
  { role: "Employee", description: "Attendance, leave, payslips", email: "esha@acme.local", icon: <UserRound className="h-4 w-4" /> },
  { role: "Platform admin", description: "Companies, plans", email: "superadmin@hrms.local", icon: <Building2 className="h-4 w-4" /> },
];

export function DemoLogin({ disabled, onPick }: { disabled?: boolean; onPick: (email: string, password: string) => void }) {
  if (!DEMO_ENABLED) return null;
  return (
    <section aria-labelledby="demo-title" className="mt-8 rounded-lg border border-dashed border-border-strong bg-surface-2/60 p-4">
      <h2 id="demo-title" className="text-sm font-semibold text-fg">
        Demo accounts
      </h2>
      <p className="mt-1 text-xs text-fg-muted">
        Pick one to sign in. Password for all: <code className="rounded bg-surface px-1 py-0.5 font-mono text-fg">{DEMO_PASSWORD}</code>
      </p>
      <ul className="mt-3 space-y-2">
        {ACCOUNTS.map((a) => (
          <li key={a.email}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(a.email, DEMO_PASSWORD)}
              className="flex w-full items-center gap-3 rounded border border-border bg-surface px-3 py-2 text-left text-sm hover:border-primary hover:bg-primary-soft focus-ring disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span className="rounded bg-primary-soft p-1.5 text-primary" aria-hidden="true">
                {a.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-fg">
                  Sign in as {a.role}
                </span>
                <span className="block truncate text-xs text-fg-muted">
                  {a.email} · {a.description}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
