import { useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CircleCheck, Play } from "lucide-react";
import {
  Button,
  ButtonLink,
  Card,
  CardBody,
  CardHeader,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Pagination,
  PersonCell,
  Select,
  Skeleton,
  StatCard,
  StatusBadge,
  Table,
  useToast,
  type Column,
} from "../../design-system";
import { api, type Payslip } from "../../lib/api";
import { currentMonth, formatMoney, fullName, monthName, shiftMonth } from "../../lib/format";
import { errorMessage, useAsync } from "../../lib/hooks";
import { useList } from "../../lib/useList";

export default function Payroll() {
  const toast = useToast();
  const [month, setMonth] = useState(shiftMonth(currentMonth(), -1));
  const [regenerate, setRegenerate] = useState(false);
  const [confirmPaid, setConfirmPaid] = useState(false);
  const [pending, setPending] = useState<"gen" | "paid" | null>(null);
  const year = Number(month.slice(0, 4));
  const list = useList((p) => api.payroll.payslips({ ...p, status: p.status || undefined }), {
    filters: { month, status: "" as "" | "GENERATED" | "PAID" },
    sortBy: "netPay",
    sortOrder: "desc",
  });
  const changeMonth = (m: string) => {
    setMonth(m);
    list.setFilter("month", m);
  };
  const summary = useAsync(() => api.payroll.summary(year), [year]);
  const unassigned = useAsync(() => api.employees.list({ pageSize: 1, hasSalaryTemplate: false, status: "ACTIVE" }), []);
  const thisMonth = summary.data?.[Number(month.slice(5)) - 1];

  const generate = async () => {
    setPending("gen");
    try {
      const r = await api.payroll.generate({ month, regenerate });
      toast.success(`Generated ${r.generated} payslip(s)${r.skipped.length ? `, skipped ${r.skipped.length}` : ""}`);
      list.reload();
      summary.reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setPending(null);
    }
  };
  const markPaid = async () => {
    setPending("paid");
    try {
      const r = await api.payroll.markPaid({ month });
      toast.success(`${r.updated} payslip(s) marked as paid`);
      setConfirmPaid(false);
      list.reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setPending(null);
    }
  };

  const columns: Column<Payslip>[] = [
    { key: "emp", header: "Employee", primary: true, render: (p) => <PersonCell name={fullName(p.employeeId)} sub={p.employeeId.code} src={p.employeeId.photoUrl} /> },
    { key: "tpl", header: "Template", render: (p) => p.templateName ?? "—", hideOnMobile: true },
    { key: "gross", header: "Gross", render: (p) => formatMoney(p.grossEarnings), className: "text-right tabular-nums" },
    { key: "lop", header: "Loss of pay", render: (p) => (p.lopDays ? `${p.lopDays} d · ${formatMoney(p.lopDeduction)}` : "—"), className: "text-right tabular-nums", hideOnMobile: true },
    { key: "ded", header: "Deductions", render: (p) => formatMoney(p.totalDeductions), className: "text-right tabular-nums", hideOnMobile: true },
    { key: "net", header: "Net pay", sortKey: "netPay", render: (p) => <span className="font-semibold">{formatMoney(p.netPay)}</span>, className: "text-right tabular-nums" },
    { key: "status", header: "Status", render: (p) => <StatusBadge status={p.status} /> },
    {
      key: "view",
      header: <span className="sr-only">View</span>,
      className: "text-right",
      render: (p) => (
        <Link to={`/app/payslips/${p.id}`} className="rounded text-sm font-medium text-primary hover:underline focus-ring">
          View<span className="sr-only"> payslip for {fullName(p.employeeId)}</span>
        </Link>
      ),
    },
  ];

  const chart = (summary.data ?? []).map((m) => ({ name: monthName(m.month).slice(0, 3), Net: m.net, Deductions: m.deductions }));

  return (
    <>
      <PageHeader title="Payroll" description="Generate monthly payslips from salary templates and attendance." actions={<ButtonLink to="/app/salary" variant="secondary">Salary setup</ButtonLink>} />

      <Card className="mb-6" aria-labelledby="run">
        <CardHeader id="run" title="Run payroll" description="Loss of pay is deducted for working days without attendance, approved WFH or paid leave." />
        <CardBody className="flex flex-wrap items-end gap-4">
          <Field label="Payroll month">
            <Input type="month" value={month} max={currentMonth()} onChange={(e) => e.target.value && changeMonth(e.target.value)} />
          </Field>
          <Checkbox label="Regenerate existing unpaid payslips" checked={regenerate} onChange={(e) => setRegenerate(e.target.checked)} className="pb-2.5" />
          <div className="flex flex-wrap gap-2">
            <Button onClick={generate} loading={pending === "gen"} icon={<Play className="h-4 w-4" aria-hidden="true" />}>
              Generate payslips
            </Button>
            <Button variant="secondary" onClick={() => setConfirmPaid(true)} disabled={!list.meta?.total} icon={<CircleCheck className="h-4 w-4" aria-hidden="true" />}>
              Mark month as paid
            </Button>
          </div>
          {!!unassigned.data?.meta.total && (
            <p className="w-full text-sm text-warning" role="note">
              {unassigned.data.meta.total} active employee(s) have no salary template and will be skipped.{" "}
              <Link to="/app/employees" className="rounded font-medium underline focus-ring">
                Assign templates
              </Link>
            </p>
          )}
        </CardBody>
      </Card>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label={`Net pay · ${monthName(Number(month.slice(5)), year)}`} value={thisMonth ? formatMoney(thisMonth.net) : "—"} />
        <StatCard label="Gross earnings" value={thisMonth ? formatMoney(thisMonth.gross) : "—"} tone="info" />
        <StatCard label="Payslips" value={thisMonth?.payslips ?? 0} tone="success" />
      </div>

      <Card className="mb-6" aria-labelledby="year">
        <CardHeader id="year" title={`Payroll cost in ${year}`} />
        <CardBody>
          {summary.loading && !summary.data ? (
            <Skeleton className="h-56" />
          ) : (
            <div className="h-56" role="img" aria-label={`Monthly net pay in ${year}: ${chart.filter((c) => c.Net).map((c) => `${c.name} ${formatMoney(c.Net)}`).join(", ") || "no payroll yet"}.`}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--c-border))" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: "rgb(var(--c-fg-muted))", fontSize: 12 }} />
                  <YAxis tick={{ fill: "rgb(var(--c-fg-muted))", fontSize: 12 }} tickFormatter={(v) => (v >= 1e5 ? `${Math.round(v / 1e3)}k` : String(v))} />
                  <Tooltip formatter={(v: number) => formatMoney(v)} contentStyle={{ background: "rgb(var(--c-surface))", border: "1px solid rgb(var(--c-border))", color: "rgb(var(--c-fg))" }} />
                  <Bar dataKey="Net" stackId="a" fill="rgb(var(--c-primary))" />
                  <Bar dataKey="Deductions" stackId="a" fill="rgb(var(--c-warning))" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardBody>
      </Card>

      <Card aria-labelledby="slips">
        <CardHeader id="slips" title={`Payslips · ${monthName(Number(month.slice(5)), year)}`} />
        <div className="border-b border-border p-4">
          <Field label="Status" className="w-full sm:w-48">
            <Select
              value={list.filters.status}
              onChange={(e) => list.setFilter("status", e.target.value as "" | "GENERATED" | "PAID")}
              placeholder="All statuses"
              options={[
                { value: "GENERATED", label: "Generated" },
                { value: "PAID", label: "Paid" },
              ]}
            />
          </Field>
        </div>
        <Table
          caption="Payslips"
          columns={columns}
          rows={list.rows}
          rowKey={(p) => p.id}
          loading={list.loading}
          error={list.error}
          onRetry={list.reload}
          sort={list.sort}
          onSortChange={list.setSort}
          empty={<EmptyState title="No payslips for this month" description="Generate payroll to create payslips." />}
        />
        <Pagination meta={list.meta} onPage={list.setPage} />
      </Card>

      <ConfirmDialog
        open={confirmPaid}
        tone="primary"
        title="Mark payroll as paid?"
        message={`All generated payslips for ${monthName(Number(month.slice(5)), year)} will be marked as paid and can no longer be regenerated.`}
        confirmLabel="Mark as paid"
        pending={pending === "paid"}
        onConfirm={markPaid}
        onClose={() => setConfirmPaid(false)}
      />
    </>
  );
}
