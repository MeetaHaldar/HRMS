import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { Monitor, Moon, Sun } from "lucide-react";
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  Checkbox,
  EmptyState,
  ErrorState,
  Field,
  Input,
  PageHeader,
  Select,
  SkeletonBlock,
  StatusBadge,
  TabPanel,
  Tabs,
  cn,
  useToast,
} from "../../design-system";
import { api, type Settings as SettingsT } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { formatDate, formatMoney, fullName, monthName, WEEKDAYS } from "../../lib/format";
import { errorMessage, fieldErrors, useAsync } from "../../lib/hooks";
import { useTheme, type ThemePreference } from "../../lib/theme";
import { PASSWORD_HINT, passwordProblem } from "../auth/ResetPassword";

export default function Settings() {
  const { user } = useAuth();
  const isHr = user?.role === "HR";
  const [params, setParams] = useSearchParams();
  const tabs = [
    { id: "account", label: "Account" },
    ...(isHr
      ? [
          { id: "company", label: "Company" },
          { id: "attendance", label: "Attendance & WFH" },
          { id: "payroll", label: "Payroll & tax" },
          { id: "subscription", label: "Subscription" },
        ]
      : []),
  ];
  const tab = tabs.find((t) => t.id === params.get("tab"))?.id ?? "account";
  return (
    <>
      <PageHeader title="Settings" />
      <Tabs label="Settings sections" tabs={tabs} value={tab} onChange={(t) => setParams(t === "account" ? {} : { tab: t }, { replace: true })} />
      <TabPanel label={tabs.find((t) => t.id === tab)?.label ?? ""}>
        {tab === "account" && <AccountSettings />}
        {tab === "company" && <CompanySettings />}
        {tab === "attendance" && <PolicySettings />}
        {tab === "payroll" && <PayrollSettings />}
        {tab === "subscription" && <SubscriptionSettings />}
      </TabPanel>
    </>
  );
}

function Section({ title, description, children, onSubmit, pending }: { title: string; description?: string; children: ReactNode; onSubmit?: (e: FormEvent) => void; pending?: boolean }) {
  const id = title.toLowerCase().replace(/\W+/g, "-");
  return (
    <Card aria-labelledby={id}>
      <CardHeader id={id} title={title} description={description} />
      <CardBody>
        {onSubmit ? (
          <form onSubmit={(e) => (e.preventDefault(), onSubmit(e))} noValidate className="space-y-4">
            {children}
            <Button type="submit" loading={pending}>
              Save
            </Button>
          </form>
        ) : (
          children
        )}
      </CardBody>
    </Card>
  );
}

function useSave() {
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const run = async (fn: () => Promise<unknown>, ok = "Settings saved") => {
    setPending(true);
    setErrors({});
    try {
      await fn();
      toast.success(ok);
      return true;
    } catch (e) {
      setErrors(fieldErrors(e));
      toast.error(errorMessage(e));
      return false;
    } finally {
      setPending(false);
    }
  };
  return { pending, errors, setErrors, run };
}

// ---- Account ----------------------------------------------------------------------

function AccountSettings() {
  const { preference, setPreference } = useTheme();
  const save = useSave();
  const [f, setF] = useState({ current: "", next: "", confirm: "" });
  const submit = async () => {
    const e: Record<string, string> = {};
    if (!f.current) e.currentPassword = "Enter your current password";
    const p = passwordProblem(f.next);
    if (p) e.newPassword = p;
    else if (f.next === f.current) e.newPassword = "New password must differ from the current one";
    if (f.confirm !== f.next) e.confirm = "Passwords do not match";
    save.setErrors(e);
    if (Object.keys(e).length) return;
    if (await save.run(() => api.auth.changePassword(f.current, f.next), "Password changed")) setF({ current: "", next: "", confirm: "" });
  };
  const options: { id: ThemePreference; label: string; icon: typeof Sun }[] = [
    { id: "light", label: "Light", icon: Sun },
    { id: "dark", label: "Dark", icon: Moon },
    { id: "system", label: "Match system", icon: Monitor },
  ];
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Section title="Appearance" description="Choose how the app looks on this device.">
        <fieldset>
          <legend className="sr-only">Theme</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {options.map((o) => (
              <label key={o.id} className={cn("flex cursor-pointer items-center gap-3 rounded border p-3 text-sm focus-within:ring-2 focus-within:ring-ring", preference === o.id ? "border-primary bg-primary-soft text-primary" : "border-border-strong text-fg")}>
                <input type="radio" name="theme" value={o.id} checked={preference === o.id} onChange={() => setPreference(o.id)} className="sr-only" />
                <o.icon className="h-4 w-4" aria-hidden="true" />
                {o.label}
              </label>
            ))}
          </div>
        </fieldset>
      </Section>
      <Section title="Change password" onSubmit={submit} pending={save.pending}>
        <Field label="Current password" error={save.errors.currentPassword} required>
          <Input type="password" autoComplete="current-password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} />
        </Field>
        <Field label="New password" hint={PASSWORD_HINT} error={save.errors.newPassword} required>
          <Input type="password" autoComplete="new-password" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} />
        </Field>
        <Field label="Confirm new password" error={save.errors.confirm} required>
          <Input type="password" autoComplete="new-password" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} />
        </Field>
      </Section>
    </div>
  );
}

// ---- Company -------------------------------------------------------------------------

function CompanySettings() {
  const company = useAsync(() => api.companies.mine(), []);
  const { refreshUser } = useAuth();
  const save = useSave();
  const [f, setF] = useState<Record<string, string> | null>(null);
  useEffect(() => {
    const c = company.data;
    if (c) setF({ name: c.name, email: c.email, phone: c.phone ?? "", address: c.address ?? "", city: c.city ?? "", state: c.state ?? "", country: c.country ?? "", logoUrl: c.logoUrl ?? "", timezone: c.timezone });
  }, [company.data]);
  if (company.error) return <ErrorState error={company.error} onRetry={company.reload} />;
  if (!f) return <SkeletonBlock lines={6} />;
  const set = (k: string) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = async () => {
    const e: Record<string, string> = {};
    if (f.name.trim().length < 2) e.name = "Name must be at least 2 characters";
    if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = "Enter a valid email";
    if (f.logoUrl && !/^https?:\/\/\S+$/i.test(f.logoUrl)) e.logoUrl = "Enter a link starting with http:// or https://";
    save.setErrors(e);
    if (Object.keys(e).length) return;
    const nul = (v: string) => v.trim() || null;
    if (
      await save.run(() =>
        api.companies.updateMine({
          name: f.name.trim(),
          email: f.email.trim(),
          phone: nul(f.phone),
          address: nul(f.address),
          city: nul(f.city),
          state: nul(f.state),
          country: nul(f.country),
          logoUrl: nul(f.logoUrl),
          timezone: f.timezone,
        }),
      )
    )
      refreshUser();
  };
  const zones = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") ?? [f.timezone];
  return (
    <Section title="Organisation profile" description="Shown on payslips and to your employees." onSubmit={submit} pending={save.pending}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Company name" error={save.errors.name} required>
          <Input value={f.name} onChange={set("name")} />
        </Field>
        <Field label="Contact email" error={save.errors.email} required>
          <Input type="email" value={f.email} onChange={set("email")} />
        </Field>
        <Field label="Phone" error={save.errors.phone}>
          <Input type="tel" value={f.phone} onChange={set("phone")} />
        </Field>
        <Field label="Time zone" hint="Used for check-in times and the attendance day." error={save.errors.timezone}>
          <Select value={f.timezone} onChange={set("timezone")} options={zones.map((z) => ({ value: z, label: z }))} />
        </Field>
        <Field label="Address" error={save.errors.address} className="sm:col-span-2">
          <Input value={f.address} onChange={set("address")} />
        </Field>
        <Field label="City" error={save.errors.city}>
          <Input value={f.city} onChange={set("city")} />
        </Field>
        <Field label="State" error={save.errors.state}>
          <Input value={f.state} onChange={set("state")} />
        </Field>
        <Field label="Country" error={save.errors.country}>
          <Input value={f.country} onChange={set("country")} />
        </Field>
        <Field label="Logo link" error={save.errors.logoUrl}>
          <Input type="url" value={f.logoUrl} onChange={set("logoUrl")} />
        </Field>
      </div>
    </Section>
  );
}

// ---- Attendance policies -------------------------------------------------------------

function PolicySettings() {
  const settings = useAsync(() => api.settings.get(), []);
  if (settings.error) return <ErrorState error={settings.error} onRetry={settings.reload} />;
  if (!settings.data) return <SkeletonBlock lines={6} />;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <WorkShiftForm initial={settings.data.workShift} />
      <div className="space-y-6">
        <WfhForm initial={settings.data.wfh} />
        <RegularizationForm initial={settings.data.regularization} />
      </div>
    </div>
  );
}

function WorkShiftForm({ initial }: { initial: SettingsT["workShift"] }) {
  const save = useSave();
  const [f, setF] = useState({ ...initial, graceMinutes: String(initial.graceMinutes) });
  const submit = async () => {
    const e: Record<string, string> = {};
    if (f.endTime <= f.startTime) e.endTime = "End time must be after start time";
    const g = Number(f.graceMinutes);
    if (!Number.isInteger(g) || g < 0 || g > 240) e.graceMinutes = "Enter 0 to 240 minutes";
    if (!f.workingDays.length) e.workingDays = "Choose at least one working day";
    save.setErrors(e);
    if (Object.keys(e).length) return;
    await save.run(() => api.settings.workShift({ startTime: f.startTime, endTime: f.endTime, graceMinutes: g, workingDays: [...f.workingDays].sort() }));
  };
  return (
    <Section title="Work shift" description="Check-ins after start time plus grace are marked late." onSubmit={submit} pending={save.pending}>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Start" error={save.errors.startTime} required>
          <Input type="time" value={f.startTime} onChange={(e) => setF({ ...f, startTime: e.target.value })} />
        </Field>
        <Field label="End" error={save.errors.endTime} required>
          <Input type="time" value={f.endTime} onChange={(e) => setF({ ...f, endTime: e.target.value })} />
        </Field>
        <Field label="Grace (minutes)" error={save.errors.graceMinutes} required>
          <Input type="number" min={0} max={240} inputMode="numeric" value={f.graceMinutes} onChange={(e) => setF({ ...f, graceMinutes: e.target.value })} />
        </Field>
      </div>
      <fieldset aria-describedby={save.errors.workingDays ? "wd-err" : undefined}>
        <legend className="mb-2 text-sm font-medium text-fg">Working days</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <Checkbox
              key={d}
              label={WEEKDAYS[d]}
              checked={f.workingDays.includes(d)}
              onChange={(e) => setF({ ...f, workingDays: e.target.checked ? [...f.workingDays, d] : f.workingDays.filter((x) => x !== d) })}
            />
          ))}
        </div>
        {save.errors.workingDays && (
          <p id="wd-err" className="mt-1 text-xs font-medium text-danger">
            {save.errors.workingDays}
          </p>
        )}
      </fieldset>
    </Section>
  );
}

function WfhForm({ initial }: { initial: SettingsT["wfh"] }) {
  const save = useSave();
  const [f, setF] = useState({ allowed: String(initial.allowedDaysPerMonth), carryForward: initial.carryForward });
  const submit = async () => {
    const n = Number(f.allowed);
    if (!Number.isInteger(n) || n < 0 || n > 31) return save.setErrors({ allowedDaysPerMonth: "Enter 0 to 31 days" });
    await save.run(() => api.settings.wfh({ allowedDaysPerMonth: n, carryForward: f.carryForward }));
  };
  return (
    <Section title="Work from home" onSubmit={submit} pending={save.pending}>
      <Field label="Days allowed per month" error={save.errors.allowedDaysPerMonth} required>
        <Input type="number" min={0} max={31} inputMode="numeric" value={f.allowed} onChange={(e) => setF({ ...f, allowed: e.target.value })} />
      </Field>
      <Checkbox label="Carry unused days forward" checked={f.carryForward} onChange={(e) => setF({ ...f, carryForward: e.target.checked })} />
    </Section>
  );
}

function RegularizationForm({ initial }: { initial: SettingsT["regularization"] }) {
  const save = useSave();
  const [allowed, setAllowed] = useState(String(initial.allowedPerMonth));
  const submit = async () => {
    const n = Number(allowed);
    if (!Number.isInteger(n) || n < 0 || n > 31) return save.setErrors({ allowedPerMonth: "Enter 0 to 31" });
    await save.run(() => api.settings.regularization({ allowedPerMonth: n }));
  };
  return (
    <Section title="Regularization" description="How many late or absent days each employee may correct per month." onSubmit={submit} pending={save.pending}>
      <Field label="Requests allowed per month" error={save.errors.allowedPerMonth} required>
        <Input type="number" min={0} max={31} inputMode="numeric" value={allowed} onChange={(e) => setAllowed(e.target.value)} />
      </Field>
    </Section>
  );
}

// ---- Payroll & tax --------------------------------------------------------------------

function PayrollSettings() {
  const settings = useAsync(() => api.settings.get(), []);
  const emps = useAsync(() => api.employees.list({ pageSize: 100, sortBy: "firstName", sortOrder: "asc", status: "ACTIVE" }), []);
  if (settings.error) return <ErrorState error={settings.error} onRetry={settings.reload} />;
  if (!settings.data) return <SkeletonBlock lines={6} />;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <PayScheduleForm initial={settings.data.paySchedule} />
      <TaxForm initial={settings.data.tax} employees={(emps.data?.data ?? []).map((e) => ({ value: e.id, label: `${fullName(e)} (${e.code})` }))} />
    </div>
  );
}

function PayScheduleForm({ initial }: { initial: SettingsT["paySchedule"] }) {
  const save = useSave();
  const now = new Date();
  const [f, setF] = useState({ payDay: initial.payDay, month: String(initial.firstPayMonth ?? now.getMonth() + 1), year: String(initial.firstPayYear ?? now.getFullYear()) });
  const submit = () => save.run(() => api.settings.paySchedule({ payDay: f.payDay, firstPayMonth: Number(f.month), firstPayYear: Number(f.year) }));
  return (
    <Section title="Pay schedule" description="Employees are paid monthly." onSubmit={submit} pending={save.pending}>
      <Field label="Pay day">
        <Select value={f.payDay} onChange={(e) => setF({ ...f, payDay: e.target.value as typeof f.payDay })} options={[{ value: "LAST_WORKING_DAY", label: "Last working day of the month" }, { value: "FIRST_DAY", label: "First day of the next month" }]} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First payroll month">
          <Select value={f.month} onChange={(e) => setF({ ...f, month: e.target.value })} options={Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: monthName(i + 1) }))} />
        </Field>
        <Field label="First payroll year">
          <Select value={f.year} onChange={(e) => setF({ ...f, year: e.target.value })} options={[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => ({ value: String(y), label: String(y) }))} />
        </Field>
      </div>
    </Section>
  );
}

function TaxForm({ initial, employees }: { initial: SettingsT["tax"]; employees: { value: string; label: string }[] }) {
  const save = useSave();
  const [f, setF] = useState({
    pan: initial.pan ?? "",
    tan: initial.tan ?? "",
    tdsCircleCode: initial.tdsCircleCode ?? "",
    deductorType: initial.deductorType ?? "",
    deductorEmployeeId: initial.deductorEmployeeId ?? "",
    deductorName: initial.deductorName ?? "",
    deductorFatherName: initial.deductorFatherName ?? "",
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = async () => {
    const e: Record<string, string> = {};
    if (f.pan && !/^[A-Z]{5}\d{4}[A-Z]$/i.test(f.pan)) e.pan = "PAN looks like ABCDE1234F";
    if (f.tan && !/^[A-Z]{4}\d{5}[A-Z]$/i.test(f.tan)) e.tan = "TAN looks like ABCD12345E";
    save.setErrors(e);
    if (Object.keys(e).length) return;
    const nul = (v: string) => v.trim() || null;
    await save.run(() =>
      api.settings.tax({
        pan: nul(f.pan),
        tan: nul(f.tan),
        tdsCircleCode: nul(f.tdsCircleCode),
        deductorType: (nul(f.deductorType) as SettingsT["tax"]["deductorType"]) ?? null,
        deductorEmployeeId: f.deductorType === "EMPLOYEE" ? nul(f.deductorEmployeeId) : null,
        deductorName: nul(f.deductorName),
        deductorFatherName: nul(f.deductorFatherName),
      }),
    );
  };
  return (
    <Section title="Tax details" description="Used on statutory filings. Tax is paid monthly." onSubmit={submit} pending={save.pending}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="PAN" error={save.errors.pan}>
          <Input value={f.pan} onChange={set("pan")} autoCapitalize="characters" spellCheck={false} />
        </Field>
        <Field label="TAN" error={save.errors.tan}>
          <Input value={f.tan} onChange={set("tan")} autoCapitalize="characters" spellCheck={false} />
        </Field>
        <Field label="TDS circle / AO code" error={save.errors.tdsCircleCode} className="sm:col-span-2">
          <Input value={f.tdsCircleCode} onChange={set("tdsCircleCode")} />
        </Field>
        <Field label="Deductor type">
          <Select value={f.deductorType} onChange={set("deductorType")} placeholder="Not set" options={[{ value: "EMPLOYEE", label: "Employee" }, { value: "NON_EMPLOYEE", label: "Non-employee" }]} />
        </Field>
        {f.deductorType === "EMPLOYEE" ? (
          <Field label="Deductor" error={save.errors.deductorEmployeeId}>
            <Select value={f.deductorEmployeeId} onChange={set("deductorEmployeeId")} placeholder="Choose an employee" options={employees} />
          </Field>
        ) : (
          <Field label="Deductor name" error={save.errors.deductorName}>
            <Input value={f.deductorName} onChange={set("deductorName")} />
          </Field>
        )}
        <Field label="Deductor's father's name" error={save.errors.deductorFatherName} className="sm:col-span-2">
          <Input value={f.deductorFatherName} onChange={set("deductorFatherName")} />
        </Field>
      </div>
    </Section>
  );
}

// ---- Subscription ------------------------------------------------------------------------

function SubscriptionSettings() {
  const history = useAsync(() => api.subscriptions.mine({ pageSize: 50, sortBy: "startDate", sortOrder: "desc" }), []);
  const plans = useAsync(() => api.subscriptions.plans({ pageSize: 50, sortBy: "price", sortOrder: "asc" }), []);
  const today = new Date().toISOString();
  const current = history.data?.data.find((s) => s.status === "ACTIVE" && s.startDate <= today && s.endDate >= today);
  const daysLeft = current ? Math.max(0, Math.ceil((new Date(current.endDate).getTime() - Date.now()) / 86_400_000)) : 0;
  return (
    <div className="space-y-6">
      <Section title="Current plan">
        {history.error ? (
          <ErrorState error={history.error} onRetry={history.reload} />
        ) : !history.data ? (
          <SkeletonBlock />
        ) : !current ? (
          <EmptyState title="No active subscription" description="Contact the platform administrator to subscribe to a plan." />
        ) : (
          <dl className="grid gap-4 sm:grid-cols-4">
            {(
              [
                ["Plan", current.planTitle],
                ["Employees", `Up to ${current.maxEmployees}`],
                ["Valid until", `${formatDate(current.endDate)} (${daysLeft} days)`],
                ["Amount", formatMoney(current.amount)],
              ] as const
            ).map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs uppercase tracking-wide text-fg-muted">{k}</dt>
                <dd className="mt-1 font-medium text-fg">{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </Section>
      <Section title="Available plans" description="Ask the platform administrator to change your plan.">
        {!plans.data ? (
          <SkeletonBlock />
        ) : plans.data.data.length === 0 ? (
          <EmptyState title="No plans published" />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {plans.data.data.map((p) => (
              <li key={p.id} className={cn("rounded-lg border p-4", current?.planId === p.id ? "border-primary" : "border-border")}>
                <p className="font-semibold text-fg">{p.title}</p>
                <p className="mt-1 text-sm text-fg-muted">{p.description}</p>
                <p className="mt-3 text-2xl font-semibold text-fg">
                  {formatMoney(p.finalPrice)} <span className="text-sm font-normal text-fg-muted">/ {p.duration === "YEARLY" ? "year" : "month"}</span>
                </p>
                {p.discountPercent > 0 && <p className="text-xs text-success">{p.discountPercent}% off {formatMoney(p.price)}</p>}
                <p className="mt-2 text-sm text-fg">Up to {p.maxEmployees} employees</p>
              </li>
            ))}
          </ul>
        )}
      </Section>
      {history.data && history.data.data.length > 0 && (
        <Section title="History">
          <ul className="divide-y divide-border text-sm">
            {history.data.data.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="text-fg">{s.planTitle}</span>
                <span className="text-fg-muted">
                  {formatDate(s.startDate)} – {formatDate(s.endDate)}
                </span>
                <span className="flex items-center gap-2">
                  {formatMoney(s.amount)} <StatusBadge status={s.status} />
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
