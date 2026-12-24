import type { ReactNode } from "react";
import { CalendarCheck, ShieldCheck, Users } from "lucide-react";

/** Split layout for sign-in pages: brand panel on large screens, form everywhere. */
export function AuthLayout({ title, subtitle, children }: { title: string; subtitle?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-primary p-10 text-primary-fg lg:flex" aria-hidden="true">
        <div className="flex items-center gap-2 text-lg font-semibold">
          <span className="flex h-9 w-9 items-center justify-center rounded bg-primary-fg/15 font-bold">HR</span>
          HRMS
        </div>
        <div className="max-w-md space-y-6">
          <p className="text-3xl font-semibold leading-tight">People, time and pay in one place.</p>
          <ul className="space-y-4 text-base">
            <li className="flex items-center gap-3">
              <Users className="h-5 w-5" /> Employee records and reporting lines
            </li>
            <li className="flex items-center gap-3">
              <CalendarCheck className="h-5 w-5" /> Attendance, leave and WFH approvals
            </li>
            <li className="flex items-center gap-3">
              <ShieldCheck className="h-5 w-5" /> Role-based access for HR, managers and staff
            </li>
          </ul>
        </div>
        <p className="text-sm opacity-90">© {new Date().getFullYear()} HRMS</p>
      </aside>
      <main id="main" className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded bg-primary font-bold text-primary-fg" aria-hidden="true">
              HR
            </span>
            <span className="text-lg font-semibold text-fg">HRMS</span>
          </div>
          <h1 className="text-2xl font-semibold text-fg">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-fg-muted">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  );
}

export function FormAlert({ tone = "danger", children }: { tone?: "danger" | "success"; children: ReactNode }) {
  const cls = tone === "danger" ? "border-danger/40 bg-danger-soft text-danger" : "border-success/40 bg-success-soft text-success";
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={`mb-4 rounded border px-3 py-2 text-sm ${cls}`}>
      {children}
    </div>
  );
}
