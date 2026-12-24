import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Building2, CalendarCheck, Cake, CreditCard, Home, Plane, TrendingUp, Users, Wallet } from "lucide-react";
import {
  Avatar,
  Badge,
  ButtonLink,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  ErrorState,
  PageHeader,
  PersonCell,
  Skeleton,
  SkeletonBlock,
  StatCard,
  StatusBadge,
} from "../../design-system";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { currentMonth, formatDate, formatMoney, fullName, monthName } from "../../lib/format";
import { useAsync } from "../../lib/hooks";
import { CheckInCard } from "../attendance/CheckInCard";

export default function Dashboard() {
  const { user } = useAuth();
  if (!user) return null;
  const first = user.name.split(" ")[0];
  if (user.role === "SUPER_ADMIN") return <PlatformDashboard />;
  return (
    <>
      <PageHeader title={`Hello, ${first}`} description={user.role === "EMPLOYEE" ? "Here is your day at a glance." : user.role === "MANAGER" ? "Your team at a glance." : "Your company at a glance."} />
      {user.role === "EMPLOYEE" ? <EmployeeDashboard /> : <CompanyDashboard hasEmployee={!!user.employeeId} isHr={user.role === "HR"} />}
    </>
  );
}

function StatGridSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" role="status" aria-label="Loading statistics">
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-28" />
      ))}
    </div>
  );
}

function CompanyDashboard({ hasEmployee, isHr }: { hasEmployee: boolean; isHr: boolean }) {
  const stats = useAsync(() => api.dashboard.stats(), []);
  const summary = useAsync(() => api.attendance.summary(currentMonth()), []);
  const s = stats.data;

  if (stats.error) return <ErrorState error={stats.error} onRetry={stats.reload} />;

  const chart = (summary.data ?? []).filter((d) => d.isWorkingDay).map((d) => ({ day: Number(d.date.slice(8)), Present: d.present, Late: d.late, "On leave": d.onLeave }));

  return (
    <div className="space-y-6">
      {hasEmployee && <CheckInCard onChange={stats.reload} />}

      {!s ? (
        <StatGridSkeleton />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Headcount" value={s.headcount.total} hint={`${s.headcount.newJoinersLast30Days} joined in the last 30 days`} icon={<Users className="h-5 w-5" />} />
          <StatCard
            label="Attendance today"
            value={`${s.attendanceToday.rate}%`}
            hint={`${s.attendanceToday.checkedIn} checked in · ${s.attendanceToday.late} late`}
            icon={<CalendarCheck className="h-5 w-5" />}
            tone="success"
          />
          <StatCard
            label="Pending leave requests"
            value={s.pending.leave}
            hint={`${s.pending.wfh} WFH · ${s.pending.regularization} regularization`}
            icon={<Plane className="h-5 w-5" />}
            tone="warning"
          />
          <StatCard label="Away today" value={s.attendanceToday.onLeave + s.attendanceToday.wfh} hint={`${s.attendanceToday.onLeave} on leave · ${s.attendanceToday.wfh} WFH`} icon={<Home className="h-5 w-5" />} tone="info" />
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2" aria-labelledby="att-chart">
          <CardHeader id="att-chart" title="Attendance this month" description={monthName(new Date().getMonth() + 1, new Date().getFullYear())} />
          <CardBody>
            {summary.loading && !summary.data ? (
              <Skeleton className="h-64" />
            ) : chart.length === 0 ? (
              <EmptyState title="No working days yet this month" />
            ) : (
              <figure>
                <div className="h-64" role="img" aria-label={`Daily attendance for ${chart.length} working days. Average present: ${Math.round(chart.reduce((a, d) => a + d.Present + d.Late, 0) / chart.length)}.`}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chart} margin={{ left: -20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--c-border))" vertical={false} />
                      <XAxis dataKey="day" tick={{ fill: "rgb(var(--c-fg-muted))", fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fill: "rgb(var(--c-fg-muted))", fontSize: 12 }} />
                      <Tooltip contentStyle={{ background: "rgb(var(--c-surface))", border: "1px solid rgb(var(--c-border))", color: "rgb(var(--c-fg))" }} />
                      <Legend />
                      <Bar dataKey="Present" stackId="a" fill="rgb(var(--c-success))" />
                      <Bar dataKey="Late" stackId="a" fill="rgb(var(--c-warning))" />
                      <Bar dataKey="On leave" stackId="a" fill="rgb(var(--c-info))" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </figure>
            )}
          </CardBody>
        </Card>

        <Card aria-labelledby="birthdays">
          <CardHeader id="birthdays" title="Upcoming birthdays" description="Next 30 days" />
          <CardBody>
            {!s ? (
              <SkeletonBlock />
            ) : s.upcomingBirthdays.length === 0 ? (
              <EmptyState icon={<Cake className="h-6 w-6" />} title="No birthdays coming up" />
            ) : (
              <ul className="space-y-3">
                {s.upcomingBirthdays.map((b) => (
                  <li key={b.employeeId} className="flex items-center justify-between gap-3">
                    <PersonCell name={b.name} sub={formatDate(b.date, { day: "numeric", month: "long" })} src={b.photoUrl} />
                    <Badge tone={b.inDays === 0 ? "success" : "neutral"}>{b.inDays === 0 ? "Today" : b.inDays === 1 ? "Tomorrow" : `In ${b.inDays} days`}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2" aria-labelledby="pending-leaves">
          <CardHeader id="pending-leaves" title="Pending leave requests" actions={<ButtonLink to="/app/approvals" variant="secondary" size="sm">Review all</ButtonLink>} />
          <CardBody className="p-0 sm:p-0">
            {!s ? (
              <div className="p-5">
                <SkeletonBlock />
              </div>
            ) : s.pendingLeaves.length === 0 ? (
              <EmptyState title="All caught up" description="There are no leave requests waiting for a decision." />
            ) : (
              <ul className="divide-y divide-border">
                {s.pendingLeaves.map((l) => (
                  <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                    <PersonCell name={fullName(l.employeeId)} sub={`${l.leaveTypeId.name} · ${l.days} day${l.days === 1 ? "" : "s"}`} src={l.employeeId.photoUrl} />
                    <span className="text-sm text-fg-muted">
                      {formatDate(l.startDate)} – {formatDate(l.endDate)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        <div className="space-y-6">
          <Card aria-labelledby="by-dept">
            <CardHeader id="by-dept" title="Headcount by department" />
            <CardBody>
              {!s ? (
                <SkeletonBlock />
              ) : s.headcount.byDepartment.length === 0 ? (
                <EmptyState title="No employees yet" />
              ) : (
                <ul className="space-y-3">
                  {s.headcount.byDepartment.map((d) => (
                    <li key={d.departmentId ?? "none"}>
                      <div className="mb-1 flex justify-between text-sm">
                        <span className="text-fg">{d.name}</span>
                        <span className="font-medium text-fg">{d.count}</span>
                      </div>
                      <div className="h-2 rounded-full bg-surface-2" aria-hidden="true">
                        <div className="h-2 rounded-full bg-primary" style={{ width: `${(d.count / Math.max(1, s.headcount.total)) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
          {isHr && s && (
            <StatCard
              label="Last payroll"
              value={s.payroll ? formatMoney(s.payroll.totalNet) : "—"}
              hint={s.payroll ? `${monthName(s.payroll.month, s.payroll.year)} · ${s.payroll.payslips} payslips` : "No payroll run yet"}
              icon={<Wallet className="h-5 w-5" />}
            />
          )}
          <HolidayList holidays={s?.upcomingHolidays} />
        </div>
      </div>
    </div>
  );
}

function HolidayList({ holidays }: { holidays?: { id: string; name: string; date: string; days: number }[] }) {
  return (
    <Card aria-labelledby="holidays">
      <CardHeader id="holidays" title="Upcoming holidays" actions={<Link to="/app/holidays" className="rounded text-sm font-medium text-primary hover:underline focus-ring">View all</Link>} />
      <CardBody>
        {!holidays ? (
          <SkeletonBlock />
        ) : holidays.length === 0 ? (
          <EmptyState title="No upcoming holidays" />
        ) : (
          <ul className="space-y-2">
            {holidays.map((h) => (
              <li key={h.id} className="flex justify-between gap-3 text-sm">
                <span className="text-fg">{h.name}</span>
                <span className="text-fg-muted">
                  {formatDate(h.date, { day: "numeric", month: "short", weekday: "short" })}
                  {h.days > 1 && ` (+${h.days - 1})`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}

function EmployeeDashboard() {
  const me = useAsync(() => api.dashboard.me(), []);
  const balances = useAsync(() => api.leave.balances(), []);
  if (me.error) return <ErrorState error={me.error} onRetry={me.reload} />;
  const d = me.data;
  return (
    <div className="space-y-6">
      <CheckInCard onChange={me.reload} />
      {!d ? (
        <StatGridSkeleton />
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Pending leave requests" value={d.pending.leave} icon={<Plane className="h-5 w-5" />} tone="warning" />
          <StatCard label="Pending WFH requests" value={d.pending.wfh} icon={<Home className="h-5 w-5" />} tone="info" />
          <StatCard
            label="Last payslip"
            value={d.lastPayslip ? formatMoney(d.lastPayslip.netPay) : "—"}
            hint={d.lastPayslip ? monthName(d.lastPayslip.month, d.lastPayslip.year) : "No payslips yet"}
            icon={<Wallet className="h-5 w-5" />}
          />
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card aria-labelledby="balances">
          <CardHeader id="balances" title="Leave balance" description={String(new Date().getFullYear())} actions={<ButtonLink to="/app/leave" size="sm">Apply for leave</ButtonLink>} />
          <CardBody>
            {balances.loading && !balances.data ? (
              <SkeletonBlock />
            ) : balances.error ? (
              <ErrorState error={balances.error} onRetry={balances.reload} />
            ) : !balances.data?.length ? (
              <EmptyState title="No leave allocations" description="Your HR team has not set up leave types yet." />
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {balances.data.map((b) => (
                  <li key={b.id} className="rounded border border-border p-3">
                    <p className="text-sm text-fg-muted">{b.leaveTypeId.name}</p>
                    <p className="mt-1 text-xl font-semibold text-fg">
                      {b.available} <span className="text-sm font-normal text-fg-muted">of {b.allocated} days left</span>
                    </p>
                    {b.pending > 0 && <p className="mt-1 text-xs text-warning">{b.pending} pending approval</p>}
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
        <HolidayList holidays={d?.upcomingHolidays} />
      </div>
    </div>
  );
}

function PlatformDashboard() {
  const st = useAsync(() => api.dashboard.platform(), []);
  return (
    <>
      <PageHeader title="Platform overview" description="Companies, users and subscriptions across the platform." />
      {st.error ? (
        <ErrorState error={st.error} onRetry={st.reload} />
      ) : !st.data ? (
        <StatGridSkeleton />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Companies" value={st.data.companies} hint={`${st.data.activeCompanies} active`} icon={<Building2 className="h-5 w-5" />} />
            <StatCard label="Users" value={st.data.users} icon={<Users className="h-5 w-5" />} tone="info" />
            <StatCard label="Active subscriptions" value={st.data.activeSubscriptions} icon={<CreditCard className="h-5 w-5" />} tone="success" />
            <StatCard label="Subscription revenue" value={formatMoney(st.data.totalRevenue)} icon={<TrendingUp className="h-5 w-5" />} tone="warning" />
          </div>
          <Card aria-labelledby="expiring">
            <CardHeader id="expiring" title="Subscriptions expiring in 30 days" actions={<ButtonLink to="/app/plans" variant="secondary" size="sm">Manage</ButtonLink>} />
            <CardBody className="p-0 sm:p-0">
              {st.data.expiringSoon.length === 0 ? (
                <EmptyState title="Nothing expiring soon" />
              ) : (
                <ul className="divide-y divide-border">
                  {st.data.expiringSoon.map((s) => {
                    const c = typeof s.companyId === "string" ? null : s.companyId;
                    return (
                      <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                        <span className="flex items-center gap-3">
                          <Avatar name={c?.name ?? "?"} size="sm" />
                          <span>
                            <span className="block font-medium text-fg">{c?.name}</span>
                            <span className="block text-xs text-fg-muted">{s.planTitle}</span>
                          </span>
                        </span>
                        <span className="flex items-center gap-2 text-sm text-fg-muted">
                          Ends {formatDate(s.endDate)} <StatusBadge status={s.status} />
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>
      )}
    </>
  );
}
