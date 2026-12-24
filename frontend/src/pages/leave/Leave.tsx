import { useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { Pencil, Plus, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  PageHeader,
  Pagination,
  Select,
  SkeletonBlock,
  StatusBadge,
  Table,
  TabPanel,
  Tabs,
  Textarea,
  useToast,
  type Column,
} from "../../design-system";
import { api, type LeaveRequest, type LeaveType, type RegularizationRequest, type WfhRequest } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { currentMonth, formatDate, formatDateTime, formatTime, todayString } from "../../lib/format";
import { errorMessage, fieldErrors, useAsync } from "../../lib/hooks";
import { useList } from "../../lib/useList";
import { MonthNav } from "../attendance/MonthCalendar";
import { requestDates } from "./requests";

export default function Leave() {
  const { user } = useAuth();
  const isHr = user?.role === "HR";
  const self = !!user?.employeeId;
  const [params, setParams] = useSearchParams();
  const tabs = [
    ...(self
      ? [
          { id: "leave", label: "My leave" },
          { id: "wfh", label: "Work from home" },
          { id: "regularization", label: "Regularization" },
        ]
      : []),
    ...(isHr ? [{ id: "types", label: "Leave types" }] : []),
  ];
  const tab = tabs.find((t) => t.id === params.get("tab"))?.id ?? tabs[0]?.id;
  if (!tab) return <EmptyState title="Leave is not available for your account" />;

  return (
    <>
      <PageHeader title="Leave" description="Apply for leave, work from home or correct your attendance." />
      <Tabs label="Leave sections" tabs={tabs} value={tab} onChange={(t) => setParams({ tab: t }, { replace: true })} />
      <TabPanel label={tabs.find((t) => t.id === tab)?.label ?? ""}>
        {tab === "leave" && <MyLeave />}
        {tab === "wfh" && <MyWfh />}
        {tab === "regularization" && <MyRegularization />}
        {tab === "types" && <LeaveTypes />}
      </TabPanel>
    </>
  );
}

function CancelButton({ label, onCancel }: { label: string; onCancel: () => Promise<unknown> }) {
  const toast = useToast();
  const [pending, setPending] = useState(false);
  return (
    <Button
      variant="ghost"
      size="sm"
      loading={pending}
      aria-label={`Cancel request for ${label}`}
      onClick={async () => {
        setPending(true);
        try {
          await onCancel();
          toast.success("Request cancelled");
        } catch (e) {
          toast.error(errorMessage(e));
        } finally {
          setPending(false);
        }
      }}
    >
      Cancel
    </Button>
  );
}

const decisionCell = (r: { decidedBy?: { name: string } | null; decisionNote?: string | null }) =>
  r.decidedBy ? (
    <span className="text-xs text-fg-muted">
      {r.decidedBy.name}
      {r.decisionNote && <>: “{r.decisionNote}”</>}
    </span>
  ) : (
    "—"
  );

// ---- My leave -----------------------------------------------------------------

function MyLeave() {
  const balances = useAsync(() => api.leave.balances(), []);
  const types = useAsync(() => api.leave.types({ isActive: true, pageSize: 100, sortBy: "name", sortOrder: "asc" }), []);
  const list = useList((p) => api.leave.requests(p), { filters: {}, sortBy: "startDate", sortOrder: "desc" });
  const [applying, setApplying] = useState(false);
  const reload = () => (list.reload(), balances.reload());

  const columns: Column<LeaveRequest>[] = [
    { key: "type", header: "Type", primary: true, render: (r) => r.leaveTypeId?.name },
    { key: "dates", header: "Dates", sortKey: "startDate", render: requestDates },
    { key: "days", header: "Days", render: (r) => r.days },
    { key: "reason", header: "Reason", render: (r) => <span className="line-clamp-2 max-w-xs">{r.reason}</span>, hideOnMobile: true },
    { key: "status", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
    { key: "decided", header: "Decision", render: decisionCell, hideOnMobile: true },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "text-right",
      render: (r) => r.status === "PENDING" && <CancelButton label={requestDates(r)} onCancel={async () => (await api.leave.cancel(r.id), reload())} />,
    },
  ];

  return (
    <div className="space-y-6">
      <Card aria-labelledby="bal">
        <CardHeader id="bal" title="Balance" description={String(new Date().getFullYear())} actions={<Button onClick={() => setApplying(true)} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>Apply for leave</Button>} />
        <CardBody>
          {balances.error ? (
            <ErrorState error={balances.error} onRetry={balances.reload} />
          ) : !balances.data ? (
            <SkeletonBlock />
          ) : balances.data.length === 0 ? (
            <EmptyState title="No leave allocations" description="Your HR team has not set up leave types with a yearly allowance." />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {balances.data.map((b) => (
                <li key={b.id} className="rounded border border-border p-3">
                  <p className="text-sm text-fg-muted">{b.leaveTypeId.name}</p>
                  <p className="mt-1 text-2xl font-semibold text-fg">{b.available}</p>
                  <p className="text-xs text-fg-muted">
                    of {b.allocated} · {b.used} used{b.pending ? ` · ${b.pending} pending` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
      <Card aria-labelledby="hist">
        <CardHeader id="hist" title="My requests" />
        <Table caption="My leave requests" columns={columns} rows={list.rows} rowKey={(r) => r.id} loading={list.loading} error={list.error} onRetry={list.reload} sort={list.sort} onSortChange={list.setSort} empty={<EmptyState title="No leave requests yet" />} />
        <Pagination meta={list.meta} onPage={list.setPage} />
      </Card>
      {applying && <ApplyLeaveModal types={types.data?.data ?? []} onClose={() => setApplying(false)} onDone={() => (setApplying(false), reload())} />}
    </div>
  );
}

function ApplyLeaveModal({ types, onClose, onDone }: { types: LeaveType[]; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ leaveTypeId: types[0]?.id ?? "", startDate: todayString(), endDate: todayString(), reason: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const submit = async () => {
    const e: Record<string, string> = {};
    if (!f.leaveTypeId) e.leaveTypeId = "Choose a leave type";
    if (!f.startDate) e.startDate = "Pick a start date";
    if (!f.endDate || f.endDate < f.startDate) e.endDate = "End date must be on or after the start date";
    if (f.reason.trim().length < 3) e.reason = "Give a short reason (at least 3 characters)";
    setErrors(e);
    if (Object.keys(e).length) return;
    setPending(true);
    try {
      const r = await api.leave.apply({ ...f, reason: f.reason.trim() });
      toast.success(`Leave requested for ${r.days} working day(s)`);
      onDone();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setPending(false);
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title="Apply for leave"
      description="Weekends and company holidays are not counted."
      onSubmit={submit}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={pending}>
            Submit request
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Leave type" error={errors.leaveTypeId} required>
          <Select value={f.leaveTypeId} onChange={(e) => setF({ ...f, leaveTypeId: e.target.value })} options={types.map((t) => ({ value: t.id, label: `${t.name}${t.isPaid ? "" : " (unpaid)"}` }))} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="From" error={errors.startDate} required>
            <Input type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value, endDate: e.target.value > f.endDate ? e.target.value : f.endDate })} />
          </Field>
          <Field label="To" error={errors.endDate} required>
            <Input type="date" value={f.endDate} min={f.startDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} />
          </Field>
        </div>
        <Field label="Reason" error={errors.reason} required>
          <Textarea value={f.reason} maxLength={500} onChange={(e) => setF({ ...f, reason: e.target.value })} />
        </Field>
      </div>
    </Modal>
  );
}

// ---- WFH ----------------------------------------------------------------------

function AllowanceCard({ title, data, month, onMonth, action }: { title: string; data?: { allowed: number; approved: number; pending: number; remaining: number }; month: string; onMonth: (m: string) => void; action: ReactNode }) {
  return (
    <Card aria-labelledby={`${title}-allow`}>
      <CardHeader id={`${title}-allow`} title={title} actions={<>{<MonthNav month={month} onChange={onMonth} />}{action}</>} />
      <CardBody>
        {!data ? (
          <SkeletonBlock lines={2} />
        ) : (
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(
              [
                ["Allowed", data.allowed],
                ["Approved", data.approved],
                ["Pending", data.pending],
                ["Remaining", data.remaining],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="rounded border border-border p-3">
                <dt className="text-xs text-fg-muted">{k}</dt>
                <dd className="text-xl font-semibold text-fg">{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </CardBody>
    </Card>
  );
}

function MyWfh() {
  const [month, setMonth] = useState(currentMonth());
  const summary = useAsync(() => api.wfh.summary(month), [month]);
  const list = useList((p) => api.wfh.list(p), { filters: {}, sortBy: "startDate", sortOrder: "desc" });
  const [applying, setApplying] = useState(false);
  const reload = () => (list.reload(), summary.reload());

  const columns: Column<WfhRequest>[] = [
    { key: "dates", header: "Dates", primary: true, sortKey: "startDate", render: requestDates },
    { key: "days", header: "Days", render: (r) => r.days },
    { key: "reason", header: "Reason", render: (r) => <span className="line-clamp-2 max-w-xs">{r.reason}</span> },
    { key: "status", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
    { key: "decided", header: "Decision", render: decisionCell, hideOnMobile: true },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "text-right",
      render: (r) => r.status === "PENDING" && <CancelButton label={requestDates(r)} onCancel={async () => (await api.wfh.cancel(r.id), reload())} />,
    },
  ];
  return (
    <div className="space-y-6">
      <AllowanceCard title="WFH allowance" data={summary.data} month={month} onMonth={setMonth} action={<Button onClick={() => setApplying(true)} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>Request WFH</Button>} />
      <Card aria-labelledby="wfh-hist">
        <CardHeader id="wfh-hist" title="My WFH requests" />
        <Table caption="My WFH requests" columns={columns} rows={list.rows} rowKey={(r) => r.id} loading={list.loading} error={list.error} onRetry={list.reload} sort={list.sort} onSortChange={list.setSort} empty={<EmptyState title="No WFH requests yet" />} />
        <Pagination meta={list.meta} onPage={list.setPage} />
      </Card>
      {applying && <SimpleRequestModal kind="wfh" onClose={() => setApplying(false)} onDone={() => (setApplying(false), reload())} />}
    </div>
  );
}

function SimpleRequestModal({ kind, onClose, onDone, dates }: { kind: "wfh" | "regularization"; onClose: () => void; onDone: () => void; dates?: { date: string; status: string; checkIn: string | null }[] }) {
  const toast = useToast();
  const [f, setF] = useState({ startDate: todayString(), endDate: todayString(), date: dates?.[0]?.date ?? "", reason: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const submit = async () => {
    const e: Record<string, string> = {};
    if (kind === "wfh") {
      if (!f.startDate) e.startDate = "Pick a start date";
      if (!f.endDate || f.endDate < f.startDate) e.endDate = "End date must be on or after the start date";
      else if (f.endDate.slice(0, 7) !== f.startDate.slice(0, 7)) e.endDate = "A request must stay within one month";
    } else if (!f.date) e.date = "Choose a day";
    if (f.reason.trim().length < 3) e.reason = "Give a short reason (at least 3 characters)";
    setErrors(e);
    if (Object.keys(e).length) return;
    setPending(true);
    try {
      if (kind === "wfh") await api.wfh.apply({ startDate: f.startDate, endDate: f.endDate, reason: f.reason.trim() });
      else await api.regularization.apply({ date: f.date, reason: f.reason.trim() });
      toast.success("Request submitted");
      onDone();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setPending(false);
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={kind === "wfh" ? "Request work from home" : "Request regularization"}
      onSubmit={submit}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={pending}>
            Submit request
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {kind === "wfh" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="From" error={errors.startDate} required>
              <Input type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value, endDate: e.target.value > f.endDate ? e.target.value : f.endDate })} />
            </Field>
            <Field label="To" error={errors.endDate} required>
              <Input type="date" value={f.endDate} min={f.startDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} />
            </Field>
          </div>
        ) : (
          <Field label="Day to regularize" error={errors.date} required hint="Only past late or absent working days are listed.">
            <Select
              value={f.date}
              onChange={(e) => setF({ ...f, date: e.target.value })}
              options={(dates ?? []).map((d) => ({
                value: d.date,
                label: `${formatDate(d.date, { weekday: "short", day: "numeric", month: "short" })} · ${d.status === "LATE" ? `late (${formatTime(d.checkIn)})` : "absent"}`,
              }))}
            />
          </Field>
        )}
        <Field label="Reason" error={errors.reason} required>
          <Textarea value={f.reason} maxLength={500} onChange={(e) => setF({ ...f, reason: e.target.value })} />
        </Field>
      </div>
    </Modal>
  );
}

// ---- Regularization -------------------------------------------------------------

function MyRegularization() {
  const [month, setMonth] = useState(currentMonth());
  const summary = useAsync(() => api.regularization.summary(month), [month]);
  const eligible = useAsync(() => api.regularization.eligible(month), [month]);
  const list = useList((p) => api.regularization.list(p), { filters: {}, sortBy: "date", sortOrder: "desc" });
  const [applying, setApplying] = useState(false);
  const reload = () => (list.reload(), summary.reload(), eligible.reload());
  const canApply = !!eligible.data?.length && (summary.data?.remaining ?? 0) > 0;

  const columns: Column<RegularizationRequest>[] = [
    { key: "date", header: "Day", primary: true, sortKey: "date", render: (r) => formatDate(r.date, { weekday: "short", day: "numeric", month: "short", year: "numeric" }) },
    { key: "reason", header: "Reason", render: (r) => <span className="line-clamp-2 max-w-xs">{r.reason}</span> },
    { key: "applied", header: "Applied", render: (r) => formatDateTime(r.createdAt), hideOnMobile: true },
    { key: "status", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
    { key: "decided", header: "Decision", render: decisionCell, hideOnMobile: true },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "text-right",
      render: (r) => r.status === "PENDING" && <CancelButton label={formatDate(r.date)} onCancel={async () => (await api.regularization.cancel(r.id), reload())} />,
    },
  ];
  return (
    <div className="space-y-6">
      <AllowanceCard
        title="Regularization allowance"
        data={summary.data}
        month={month}
        onMonth={setMonth}
        action={
          <Button onClick={() => setApplying(true)} disabled={!canApply} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
            Request
          </Button>
        }
      />
      {eligible.data && eligible.data.length === 0 && <p className="text-sm text-fg-muted">No late or absent days to regularize in this month.</p>}
      <Card aria-labelledby="reg-hist">
        <CardHeader id="reg-hist" title="My regularization requests" />
        <Table caption="My regularization requests" columns={columns} rows={list.rows} rowKey={(r) => r.id} loading={list.loading} error={list.error} onRetry={list.reload} sort={list.sort} onSortChange={list.setSort} empty={<EmptyState title="No regularization requests yet" />} />
        <Pagination meta={list.meta} onPage={list.setPage} />
      </Card>
      {applying && <SimpleRequestModal kind="regularization" dates={eligible.data} onClose={() => setApplying(false)} onDone={() => (setApplying(false), reload())} />}
    </div>
  );
}

// ---- Leave types (HR) -------------------------------------------------------------

function LeaveTypes() {
  const toast = useToast();
  const list = useList(api.leave.types, { filters: {}, sortBy: "name", sortOrder: "asc", pageSize: 50 });
  const [editing, setEditing] = useState<LeaveType | "new" | null>(null);
  const [deleting, setDeleting] = useState<LeaveType | null>(null);
  const [pending, setPending] = useState(false);

  const remove = async () => {
    if (!deleting) return;
    setPending(true);
    try {
      const r = await api.leave.deleteType(deleting.id);
      toast.success(r.deactivated ? `${deleting.name} is in use, so it was deactivated instead` : `${deleting.name} deleted`);
      setDeleting(null);
      list.reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setPending(false);
    }
  };

  const columns: Column<LeaveType>[] = [
    { key: "name", header: "Name", primary: true, sortKey: "name", render: (t) => <span className="font-medium">{t.name}</span> },
    { key: "days", header: "Days per year", render: (t) => (t.daysPerYear ? t.daysPerYear : "Unlimited") },
    { key: "paid", header: "Paid", render: (t) => (t.isPaid ? <Badge tone="success">Paid</Badge> : <Badge>Unpaid</Badge>) },
    { key: "active", header: "Status", render: (t) => <StatusBadge status={t.isActive ? "ACTIVE" : "INACTIVE"} /> },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "text-right",
      render: (t) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditing(t)} aria-label={`Edit ${t.name}`}>
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 text-danger" onClick={() => setDeleting(t)} aria-label={`Delete ${t.name}`}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      ),
    },
  ];
  return (
    <Card>
      <CardHeader title="Leave types" description="Allowances reset every calendar year." actions={<Button onClick={() => setEditing("new")} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>Add leave type</Button>} />
      <Table caption="Leave types" columns={columns} rows={list.rows} rowKey={(t) => t.id} loading={list.loading} error={list.error} onRetry={list.reload} sort={list.sort} onSortChange={list.setSort} empty={<EmptyState title="No leave types yet" />} />
      <Pagination meta={list.meta} onPage={list.setPage} />
      {editing && <LeaveTypeModal type={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} onSaved={() => (setEditing(null), list.reload())} />}
      <ConfirmDialog open={!!deleting} title="Delete leave type?" message={`Delete ${deleting?.name}? Types already used in requests are deactivated instead.`} confirmLabel="Delete" pending={pending} onConfirm={remove} onClose={() => setDeleting(null)} />
    </Card>
  );
}

function LeaveTypeModal({ type, onClose, onSaved }: { type?: LeaveType; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ name: type?.name ?? "", daysPerYear: String(type?.daysPerYear ?? 12), isPaid: type?.isPaid ?? true, isActive: type?.isActive ?? true });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const submit = async () => {
    const e: Record<string, string> = {};
    if (f.name.trim().length < 2) e.name = "Name must be at least 2 characters";
    const d = Number(f.daysPerYear);
    if (!Number.isInteger(d) || d < 0 || d > 366) e.daysPerYear = "Enter 0 to 366";
    setErrors(e);
    if (Object.keys(e).length) return;
    setPending(true);
    try {
      const body = { name: f.name.trim(), daysPerYear: d, isPaid: f.isPaid, isActive: f.isActive };
      await (type ? api.leave.updateType(type.id, body) : api.leave.createType(body));
      toast.success(type ? "Leave type updated" : "Leave type created");
      onSaved();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setPending(false);
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={type ? "Edit leave type" : "Add leave type"}
      onSubmit={submit}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={pending}>
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Name" error={errors.name} required>
          <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label="Days per year" hint="Use 0 for no limit (no balance is tracked)." error={errors.daysPerYear} required>
          <Input type="number" min={0} max={366} inputMode="numeric" value={f.daysPerYear} onChange={(e) => setF({ ...f, daysPerYear: e.target.value })} />
        </Field>
        <Checkbox label="Paid leave" checked={f.isPaid} onChange={(e) => setF({ ...f, isPaid: e.target.checked })} />
        <Checkbox label="Active (employees can apply)" checked={f.isActive} onChange={(e) => setF({ ...f, isActive: e.target.checked })} />
      </div>
    </Modal>
  );
}

