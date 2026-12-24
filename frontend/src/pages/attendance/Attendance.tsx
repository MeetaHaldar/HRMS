import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  ErrorState,
  Field,
  Input,
  PageHeader,
  Pagination,
  PersonCell,
  Select,
  SkeletonBlock,
  StatusBadge,
  Table,
  TabPanel,
  Tabs,
  cn,
  type Column,
} from "../../design-system";
import { api, type DailyCategory, type DailyRow } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { currentMonth, formatDate, formatMinutes, formatTime, fullName, todayString } from "../../lib/format";
import { useAsync, useDebounced } from "../../lib/hooks";
import { CheckInCard } from "./CheckInCard";
import { MonthCalendar, MonthNav } from "./MonthCalendar";

export default function Attendance() {
  const { user } = useAuth();
  const canReport = user?.role === "HR" || user?.role === "MANAGER";
  const hasEmployee = !!user?.employeeId;
  const [params, setParams] = useSearchParams();
  const tabs = [...(hasEmployee ? [{ id: "mine", label: "My attendance" }] : []), ...(canReport ? [{ id: "daily", label: user?.role === "HR" ? "Daily report" : "Team today" }] : [])];
  const tab = tabs.find((t) => t.id === params.get("tab"))?.id ?? tabs[0]?.id;

  return (
    <>
      <PageHeader title="Attendance" description="Check in, review your month and see who is in today." />
      {tabs.length > 1 && <Tabs label="Attendance views" tabs={tabs} value={tab} onChange={(t) => setParams({ tab: t }, { replace: true })} />}
      <TabPanel label={tabs.find((t) => t.id === tab)?.label ?? "Attendance"}>{tab === "daily" ? <DailyReport /> : <MyAttendance />}</TabPanel>
    </>
  );
}

function MyAttendance() {
  const [month, setMonth] = useState(currentMonth());
  const data = useAsync(() => api.attendance.monthly(month), [month]);
  return (
    <div className="space-y-6">
      <CheckInCard onChange={data.reload} />
      <Card aria-labelledby="my-month">
        <CardHeader
          id="my-month"
          title="My month"
          description={
            <>
              Missed a day?{" "}
              <Link to="/app/leave?tab=regularization" className="rounded font-medium text-primary hover:underline focus-ring">
                Request regularization
              </Link>
            </>
          }
          actions={<MonthNav month={month} onChange={setMonth} max={currentMonth()} />}
        />
        <CardBody>{data.error ? <ErrorState error={data.error} onRetry={data.reload} /> : !data.data ? <SkeletonBlock lines={6} /> : <MonthCalendar data={data.data} />}</CardBody>
      </Card>
    </div>
  );
}

const CATEGORIES: { id: DailyCategory; label: string; count: (c: NonNullable<ReturnType<typeof countsOf>>) => number }[] = [
  { id: "all", label: "Everyone", count: (c) => c.total },
  { id: "checked_in", label: "Checked in", count: (c) => c.checkedIn },
  { id: "yet_to_check_in", label: "Not checked in", count: (c) => c.yetToCheckIn },
  { id: "late", label: "Late", count: (c) => c.late },
  { id: "on_leave", label: "On leave", count: (c) => c.onLeave },
  { id: "wfh", label: "WFH", count: (c) => c.wfh },
];
const countsOf = (m?: { counts: { total: number; checkedIn: number; late: number; onLeave: number; wfh: number; yetToCheckIn: number } }) => m?.counts;

function DailyReport() {
  const [date, setDate] = useState(todayString());
  const [category, setCategory] = useState<DailyCategory>("all");
  const [search, setSearch] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const departments = useAsync(() => api.departments.list({ pageSize: 100, sortBy: "name", sortOrder: "asc" }), []);
  const data = useAsync(() => api.attendance.daily({ date, category, search: q || undefined, departmentId: departmentId || undefined, page, pageSize: 20 }), [date, category, q, departmentId, page]);
  const counts = countsOf(data.data?.meta);

  const columns: Column<DailyRow>[] = [
    {
      key: "emp",
      header: "Employee",
      primary: true,
      render: (r) => (
        <Link to={`/app/employees/${r.employee.id}`} className="rounded focus-ring">
          <PersonCell name={fullName(r.employee)} sub={r.employee.designationId?.name ?? r.employee.code} src={r.employee.photoUrl} />
        </Link>
      ),
    },
    { key: "dept", header: "Department", render: (r) => r.employee.departmentId?.name ?? "—", hideOnMobile: true },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <span className="flex flex-wrap gap-1">
          <StatusBadge status={r.status} />
          {r.wfh && <StatusBadge status="WFH" />}
        </span>
      ),
    },
    { key: "in", header: "Check in", render: (r) => formatTime(r.attendance?.checkIn) },
    { key: "out", header: "Check out", render: (r) => formatTime(r.attendance?.checkOut) },
    { key: "hours", header: "Worked", render: (r) => formatMinutes(r.attendance?.workMinutes ?? 0), hideOnMobile: true },
    {
      key: "leave",
      header: "Leave",
      hideOnMobile: true,
      render: (r) => (r.leave ? `${r.leave.leaveTypeId?.name ?? "Leave"} until ${formatDate(r.leave.endDate, { day: "numeric", month: "short" })}` : "—"),
    },
  ];

  return (
    <Card>
      <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-3">
        <Field label="Date">
          <Input type="date" value={date} max={todayString()} onChange={(e) => (setDate(e.target.value || todayString()), setPage(1))} />
        </Field>
        <Field label="Search">
          <Input type="search" placeholder="Name, code or email" value={search} onChange={(e) => (setSearch(e.target.value), setPage(1))} />
        </Field>
        <Field label="Department">
          <Select
            value={departmentId}
            onChange={(e) => (setDepartmentId(e.target.value), setPage(1))}
            placeholder="All departments"
            options={(departments.data?.data ?? []).map((d) => ({ value: d.id, label: d.name }))}
          />
        </Field>
      </div>
      <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-2 border-b border-border p-4">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={category === c.id}
            onClick={() => (setCategory(c.id), setPage(1))}
            className={cn(
              "rounded-full border px-3 py-1 text-sm font-medium focus-ring",
              category === c.id ? "border-primary bg-primary text-primary-fg" : "border-border-strong bg-surface text-fg hover:bg-surface-2",
            )}
          >
            {c.label}
            {counts && <span className="ml-1.5 tabular-nums opacity-90">{c.count(counts)}</span>}
          </button>
        ))}
      </div>
      {data.data && !data.data.meta.isWorkingDay && <p className="border-b border-border bg-info-soft px-4 py-2 text-sm text-info">{formatDate(date)} is not a working day.</p>}
      <Table
        caption={`Attendance on ${formatDate(date)}`}
        columns={columns}
        rows={data.data?.data}
        rowKey={(r) => r.employee.id}
        loading={data.loading}
        error={data.error}
        onRetry={data.reload}
        empty={<EmptyState title="No one in this view" description="Try another status filter or date." />}
      />
      <Pagination meta={data.data?.meta} onPage={setPage} />
    </Card>
  );
}
