import { useState } from "react";
import { Link } from "react-router-dom";
import { Card, EmptyState, Field, PageHeader, Pagination, Select, StatusBadge, Table, type Column } from "../../design-system";
import { api, type Payslip } from "../../lib/api";
import { formatMoney, monthName } from "../../lib/format";
import { useList } from "../../lib/useList";

export default function MyPayslips() {
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const list = useList((p) => api.payroll.payslips(p), { filters: { year }, sortBy: "year", sortOrder: "desc" });

  const columns: Column<Payslip>[] = [
    { key: "month", header: "Month", primary: true, render: (p) => <span className="font-medium">{monthName(p.month, p.year)}</span> },
    { key: "gross", header: "Gross", render: (p) => formatMoney(p.grossEarnings), className: "tabular-nums" },
    { key: "ded", header: "Deductions", render: (p) => formatMoney(p.totalDeductions + p.lopDeduction), className: "tabular-nums" },
    { key: "net", header: "Net pay", render: (p) => <span className="font-semibold">{formatMoney(p.netPay)}</span>, className: "tabular-nums" },
    { key: "status", header: "Status", render: (p) => <StatusBadge status={p.status} /> },
    {
      key: "view",
      header: <span className="sr-only">View</span>,
      className: "text-right",
      render: (p) => (
        <Link to={`/app/payslips/${p.id}`} className="rounded text-sm font-medium text-primary hover:underline focus-ring">
          View<span className="sr-only"> payslip for {monthName(p.month, p.year)}</span>
        </Link>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="My payslips"
        actions={
          <Field label="Year" hideLabel>
            <Select
              value={String(year)}
              onChange={(e) => {
                setYear(Number(e.target.value));
                list.setFilter("year", Number(e.target.value));
              }}
              options={Array.from({ length: 5 }, (_, i) => String(thisYear - i)).map((y) => ({ value: y, label: y }))}
            />
          </Field>
        }
      />
      <Card>
        <Table caption={`Payslips for ${year}`} columns={columns} rows={list.rows} rowKey={(p) => p.id} loading={list.loading} error={list.error} onRetry={list.reload} empty={<EmptyState title={`No payslips for ${year}`} />} />
        <Pagination meta={list.meta} onPage={list.setPage} />
      </Card>
    </>
  );
}
