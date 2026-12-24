import { useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ExternalLink, Pencil, Trash2 } from "lucide-react";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  PersonCell,
  SkeletonBlock,
  StatusBadge,
  useToast,
} from "../../design-system";
import { api } from "../../lib/api";
import { ROLE_LABEL, useAuth } from "../../lib/auth";
import { currentMonth, formatDate, formatMoney, fullName } from "../../lib/format";
import { errorMessage, useAsync } from "../../lib/hooks";
import { EmployeeFormModal } from "./EmployeeForm";

export function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-fg-muted">{label}</dt>
      <dd className="mt-1 text-sm text-fg">{children || "—"}</dd>
    </div>
  );
}

export default function EmployeeProfile() {
  const { id = "" } = useParams();
  const { user } = useAuth();
  const isHr = user?.role === "HR";
  const toast = useToast();
  const navigate = useNavigate();
  const emp = useAsync(() => api.employees.get(id), [id]);
  const reports = useAsync(() => api.employees.reports(id), [id]);
  const docs = useAsync(() => api.employees.documents(id), [id]);
  const balances = useAsync(() => api.leave.balances({ employeeId: id }), [id]);
  const month = useAsync(() => api.attendance.monthly(currentMonth(), id), [id]);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pending, setPending] = useState(false);

  if (emp.error) return <ErrorState error={emp.error} onRetry={emp.reload} />;
  const e = emp.data;
  if (!e) return <SkeletonBlock lines={6} label="Loading employee" />;

  const remove = async () => {
    setPending(true);
    try {
      await api.employees.remove(e.id);
      toast.success(`${fullName(e)} was removed`);
      navigate("/app/employees", { replace: true });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-4 text-sm">
        <ol className="flex items-center gap-2 text-fg-muted">
          <li>
            <Link to="/app/employees" className="rounded hover:text-fg focus-ring">
              Employees
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-fg">
            {fullName(e)}
          </li>
        </ol>
      </nav>

      <Card className="mb-6">
        <CardBody className="flex flex-wrap items-center gap-4">
          <Avatar name={fullName(e)} src={e.photoUrl} size="lg" />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold text-fg">{fullName(e)}</h1>
            <p className="text-sm text-fg-muted">
              {e.designationId?.name ?? "No designation"} · {e.departmentId?.name ?? "No department"} · <span className="font-mono">{e.code}</span>
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <StatusBadge status={e.status} />
              {e.account && <Badge tone="primary">{ROLE_LABEL[e.account.role]}</Badge>}
              {!e.account && isHr && <Badge>No sign-in account</Badge>}
            </div>
          </div>
          {isHr && (
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setEditing(true)} icon={<Pencil className="h-4 w-4" aria-hidden="true" />}>
                Edit
              </Button>
              {user?.employeeId !== e.id && (
                <Button variant="danger" onClick={() => setDeleting(true)} icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}>
                  Remove
                </Button>
              )}
            </div>
          )}
        </CardBody>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card aria-labelledby="details">
            <CardHeader id="details" title="Details" />
            <CardBody>
              <dl className="grid gap-5 sm:grid-cols-2">
                <Detail label="Email">
                  <a href={`mailto:${e.email}`} className="rounded text-primary hover:underline focus-ring">
                    {e.email}
                  </a>
                </Detail>
                <Detail label="Phone">{e.phone}</Detail>
                <Detail label="Join date">{formatDate(e.joinDate)}</Detail>
                <Detail label="Date of birth">{e.dateOfBirth && formatDate(e.dateOfBirth, { day: "numeric", month: "long" })}</Detail>
                <Detail label="Gender">{e.gender && e.gender[0] + e.gender.slice(1).toLowerCase()}</Detail>
                <Detail label="Reports to">
                  {e.managerId && (
                    <Link to={`/app/employees/${e.managerId.id}`} className="rounded text-primary hover:underline focus-ring">
                      {fullName(e.managerId)}
                    </Link>
                  )}
                </Detail>
                {isHr && <Detail label="Salary template">{e.salaryTemplateId && `${e.salaryTemplateId.name} (${formatMoney(e.salaryTemplateId.annualCtc)} / year)`}</Detail>}
                <Detail label="Address">{e.address}</Detail>
              </dl>
            </CardBody>
          </Card>

          <Card aria-labelledby="att-month">
            <CardHeader id="att-month" title="Attendance this month" />
            <CardBody>
              {month.error ? (
                <ErrorState error={month.error} onRetry={month.reload} />
              ) : !month.data ? (
                <SkeletonBlock />
              ) : (
                <dl className="grid grid-cols-2 gap-4 sm:grid-cols-5">
                  {(
                    [
                      ["Present", month.data.summary.present],
                      ["Late", month.data.summary.late],
                      ["Absent", month.data.summary.absent],
                      ["On leave", month.data.summary.onLeave],
                      ["WFH", month.data.summary.wfh],
                    ] as const
                  ).map(([k, v]) => (
                    <div key={k} className="rounded border border-border p-3 text-center">
                      <dt className="text-xs text-fg-muted">{k}</dt>
                      <dd className="text-xl font-semibold text-fg">{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </CardBody>
          </Card>

          <Card aria-labelledby="docs">
            <CardHeader id="docs" title="Documents" />
            <CardBody className="p-0 sm:p-0">
              {docs.error ? (
                <ErrorState error={docs.error} onRetry={docs.reload} />
              ) : !docs.data ? (
                <div className="p-5">
                  <SkeletonBlock />
                </div>
              ) : docs.data.length === 0 ? (
                <EmptyState title="No documents" />
              ) : (
                <ul className="divide-y divide-border">
                  {docs.data.map((d) => (
                    <li key={d.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                      <span className="truncate text-fg">{d.name}</span>
                      <a href={d.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 rounded font-medium text-primary hover:underline focus-ring">
                        Open <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="sr-only">{d.name} (opens in a new tab)</span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>

        <div className="space-y-6">
          <Card aria-labelledby="leave-bal">
            <CardHeader id="leave-bal" title="Leave balance" />
            <CardBody>
              {balances.error ? (
                <ErrorState error={balances.error} onRetry={balances.reload} />
              ) : !balances.data ? (
                <SkeletonBlock />
              ) : balances.data.length === 0 ? (
                <EmptyState title="No allocations" />
              ) : (
                <ul className="space-y-2 text-sm">
                  {balances.data.map((b) => (
                    <li key={b.id} className="flex justify-between">
                      <span className="text-fg">{b.leaveTypeId.name}</span>
                      <span className="text-fg-muted">
                        <span className="font-medium text-fg">{b.available}</span> / {b.allocated} left
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>

          <Card aria-labelledby="reports">
            <CardHeader id="reports" title="Direct reports" />
            <CardBody>
              {reports.error ? (
                <ErrorState error={reports.error} onRetry={reports.reload} />
              ) : !reports.data ? (
                <SkeletonBlock />
              ) : reports.data.length === 0 ? (
                <EmptyState title="No direct reports" />
              ) : (
                <ul className="space-y-3">
                  {reports.data.map((r) => (
                    <li key={r.id}>
                      <Link to={`/app/employees/${r.id}`} className="block rounded focus-ring">
                        <PersonCell name={fullName(r)} sub={r.designationId?.name} src={r.photoUrl} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      {editing && (
        <EmployeeFormModal
          open
          employee={e}
          onClose={() => setEditing(false)}
          onSaved={(saved) => {
            setEditing(false);
            emp.setData(saved);
          }}
        />
      )}
      <ConfirmDialog
        open={deleting}
        title="Remove employee?"
        message={`${fullName(e)} will be hidden from lists and their sign-in will be disabled. Their direct reports move to their manager. Records are kept for audit.`}
        confirmLabel="Remove employee"
        pending={pending}
        onConfirm={remove}
        onClose={() => setDeleting(false)}
      />
    </>
  );
}
