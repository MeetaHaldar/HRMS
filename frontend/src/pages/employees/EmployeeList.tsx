import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Search, UserPlus } from "lucide-react";
import { Button, Card, EmptyState, Field, Input, PageHeader, Pagination, PersonCell, Select, StatusBadge, Table, type Column } from "../../design-system";
import { api, type Employee } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { formatDate, fullName } from "../../lib/format";
import { useAsync } from "../../lib/hooks";
import { useList } from "../../lib/useList";
import { EmployeeFormModal } from "./EmployeeForm";

export default function EmployeeList() {
  const { user } = useAuth();
  const isHr = user?.role === "HR";
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(params.get("new") === "1");

  const list = useList((p) => api.employees.list({ ...p, status: p.status || undefined, departmentId: p.departmentId || undefined }), {
    filters: { search: params.get("search") ?? "", departmentId: "", status: "ACTIVE" as "" | "ACTIVE" | "INACTIVE" },
    sortBy: "firstName",
    sortOrder: "asc",
  });
  const departments = useAsync(() => api.departments.list({ pageSize: 100, sortBy: "name", sortOrder: "asc" }), []);

  const columns: Column<Employee>[] = [
    {
      key: "name",
      header: "Employee",
      sortKey: "firstName",
      primary: true,
      render: (e) => (
        <Link to={`/app/employees/${e.id}`} className="rounded focus-ring">
          <PersonCell name={fullName(e)} sub={e.email} src={e.photoUrl} />
        </Link>
      ),
    },
    { key: "code", header: "Code", sortKey: "code", render: (e) => <span className="font-mono text-xs">{e.code}</span> },
    { key: "dept", header: "Department", render: (e) => e.departmentId?.name ?? "—" },
    { key: "desig", header: "Designation", render: (e) => e.designationId?.name ?? "—", hideOnMobile: true },
    { key: "manager", header: "Manager", render: (e) => (e.managerId ? fullName(e.managerId) : "—"), hideOnMobile: true },
    { key: "joined", header: "Joined", sortKey: "joinDate", render: (e) => formatDate(e.joinDate) },
    { key: "status", header: "Status", render: (e) => <StatusBadge status={e.status} /> },
  ];

  return (
    <>
      <PageHeader
        title="Employees"
        description={isHr ? "Everyone in your company." : "People in your reporting line."}
        actions={
          isHr && (
            <Button onClick={() => setCreating(true)} icon={<UserPlus className="h-4 w-4" aria-hidden="true" />}>
              Add employee
            </Button>
          )
        }
      />
      <Card>
        <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-[1fr_auto_auto]">
          <Field label="Search employees" hideLabel>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" aria-hidden="true" />
              <Input
                type="search"
                placeholder="Search by name, code or email"
                className="pl-9"
                value={list.filters.search}
                onChange={(e) => {
                  list.setFilter("search", e.target.value);
                  setParams(e.target.value ? { search: e.target.value } : {}, { replace: true });
                }}
              />
            </div>
          </Field>
          <Field label="Department" hideLabel>
            <Select
              value={list.filters.departmentId}
              onChange={(e) => list.setFilter("departmentId", e.target.value)}
              placeholder="All departments"
              options={(departments.data?.data ?? []).map((d) => ({ value: d.id, label: d.name }))}
            />
          </Field>
          <Field label="Status" hideLabel>
            <Select
              value={list.filters.status}
              onChange={(e) => list.setFilter("status", e.target.value as "" | "ACTIVE" | "INACTIVE")}
              placeholder="Any status"
              options={[
                { value: "ACTIVE", label: "Active" },
                { value: "INACTIVE", label: "Inactive" },
              ]}
            />
          </Field>
        </div>
        <Table
          caption="Employees"
          columns={columns}
          rows={list.rows}
          rowKey={(e) => e.id}
          loading={list.loading}
          error={list.error}
          onRetry={list.reload}
          sort={list.sort}
          onSortChange={list.setSort}
          empty={
            <EmptyState
              title={list.filters.search ? "No employees match your search" : "No employees yet"}
              description={isHr && !list.filters.search ? "Add your first employee to get started." : undefined}
              action={isHr && !list.filters.search && <Button onClick={() => setCreating(true)}>Add employee</Button>}
            />
          }
        />
        <Pagination meta={list.meta} onPage={list.setPage} />
      </Card>
      {creating && (
        <EmployeeFormModal
          open
          onClose={() => setCreating(false)}
          onSaved={(e) => {
            setCreating(false);
            navigate(`/app/employees/${e.id}`);
          }}
        />
      )}
    </>
  );
}
