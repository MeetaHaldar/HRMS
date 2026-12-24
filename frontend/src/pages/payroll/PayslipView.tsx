import { Link, useParams } from "react-router-dom";
import { Printer } from "lucide-react";
import { Button, Card, CardBody, ErrorState, SkeletonBlock, StatusBadge } from "../../design-system";
import { api, type PayLine } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { formatDate, formatMoney, fullName, monthName } from "../../lib/format";
import { useAsync } from "../../lib/hooks";

function Lines({ title, lines, total }: { title: string; lines: PayLine[]; total: number }) {
  return (
    <section aria-label={title}>
      <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-fg-muted">{title}</h3>
      <table className="w-full text-sm">
        <tbody>
          {lines.map((l, i) => (
            <tr key={i} className="border-b border-border">
              <td className="py-1.5 text-fg">{l.name}</td>
              <td className="py-1.5 text-right tabular-nums text-fg">{formatMoney(l.amount)}</td>
            </tr>
          ))}
          {lines.length === 0 && (
            <tr>
              <td className="py-1.5 text-fg-muted">None</td>
            </tr>
          )}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className="pt-2 text-left font-medium text-fg">
              Total
            </th>
            <td className="pt-2 text-right font-medium tabular-nums text-fg">{formatMoney(total)}</td>
          </tr>
        </tfoot>
      </table>
    </section>
  );
}

export default function PayslipView() {
  const { id = "" } = useParams();
  const { user } = useAuth();
  const slip = useAsync(() => api.payroll.payslip(id), [id]);
  if (slip.error) return <ErrorState error={slip.error} onRetry={slip.reload} />;
  const p = slip.data;
  if (!p) return <SkeletonBlock lines={8} label="Loading payslip" />;
  const back = user?.role === "HR" ? "/app/payroll" : "/app/payslips";

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link to={back} className="rounded text-sm font-medium text-primary hover:underline focus-ring">
          ← Back to payslips
        </Link>
        <Button variant="secondary" onClick={() => window.print()} icon={<Printer className="h-4 w-4" aria-hidden="true" />}>
          Print or save as PDF
        </Button>
      </div>
      <Card id="print-area">
        <CardBody className="space-y-6">
          <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
            <div>
              <p className="text-lg font-semibold text-fg">{p.company?.name}</p>
              <p className="text-sm text-fg-muted">{[p.company?.address, p.company?.city, p.company?.country].filter(Boolean).join(", ")}</p>
            </div>
            <div className="text-right">
              <h1 className="text-xl font-semibold text-fg">Payslip · {monthName(p.month, p.year)}</h1>
              <StatusBadge status={p.status} />
            </div>
          </header>
          <dl className="grid gap-4 text-sm sm:grid-cols-4">
            {(
              [
                ["Employee", fullName(p.employeeId)],
                ["Code", p.employeeId.code],
                ["Designation", p.employeeId.designationId?.name ?? "—"],
                ["Department", p.employeeId.departmentId?.name ?? "—"],
                ["Joined", formatDate(p.employeeId.joinDate)],
                ["Annual CTC", formatMoney(p.annualCtc)],
                ["Days in month", String(p.daysInMonth)],
                ["Loss-of-pay days", String(p.lopDays)],
              ] as const
            ).map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs uppercase tracking-wide text-fg-muted">{k}</dt>
                <dd className="mt-0.5 font-medium text-fg">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="grid gap-6 md:grid-cols-2">
            <Lines title="Earnings" lines={p.earnings} total={p.grossEarnings} />
            <Lines
              title="Deductions"
              lines={[...p.deductions, ...(p.lopDeduction ? [{ componentId: null, name: `Loss of pay (${p.lopDays} day${p.lopDays === 1 ? "" : "s"})`, amount: p.lopDeduction }] : [])]}
              total={p.totalDeductions + p.lopDeduction}
            />
            {p.reimbursements.length > 0 && <Lines title="Reimbursements" lines={p.reimbursements} total={p.totalReimbursements} />}
          </div>
          <div className="flex items-center justify-between rounded-lg bg-primary-soft px-4 py-3">
            <span className="font-semibold text-fg">Net pay</span>
            <span className="text-2xl font-semibold tabular-nums text-primary">{formatMoney(p.netPay)}</span>
          </div>
        </CardBody>
      </Card>
    </>
  );
}
