import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Check, X } from "lucide-react";
import { Button, Card, EmptyState, Field, PageHeader, Pagination, PersonCell, Select, StatusBadge, Table, TabPanel, Tabs, type Column } from "../../design-system";
import { api, type ListParams, type Paged, type RequestStatus } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { formatDateTime, fullName } from "../../lib/format";
import { useList } from "../../lib/useList";
import { DecisionModal, KIND_LABEL, requestDates, requestSummary, type AnyRequest, type Kind } from "./requests";

type Filters = { status: RequestStatus | ""; actionable: boolean };

const SOURCES: Record<Kind, { list: (p: ListParams & Filters) => Promise<Paged<AnyRequest>>; approve: (id: string, n?: string) => Promise<unknown>; reject: (id: string, n?: string) => Promise<unknown>; sortBy: string }> = {
  leave: {
    list: (p) => api.leave.requests({ ...p, status: p.status || undefined, actionable: p.actionable || undefined }),
    approve: api.leave.approve,
    reject: api.leave.reject,
    sortBy: "createdAt",
  },
  wfh: {
    list: (p) => api.wfh.list({ ...p, status: p.status || undefined, actionable: p.actionable || undefined }),
    approve: api.wfh.approve,
    reject: api.wfh.reject,
    sortBy: "createdAt",
  },
  regularization: {
    list: (p) => api.regularization.list({ ...p, status: p.status || undefined, actionable: p.actionable || undefined }),
    approve: api.regularization.approve,
    reject: api.regularization.reject,
    sortBy: "createdAt",
  },
};

export default function Approvals() {
  const [params, setParams] = useSearchParams();
  const tab = (["leave", "wfh", "regularization"].includes(params.get("tab") ?? "") ? params.get("tab") : "leave") as Kind;
  return (
    <>
      <PageHeader title="Approvals" description="Leave, work-from-home and regularization requests from your team." />
      <Tabs
        label="Request types"
        value={tab}
        onChange={(t) => setParams(t === "leave" ? {} : { tab: t }, { replace: true })}
        tabs={(Object.keys(KIND_LABEL) as Kind[]).map((k) => ({ id: k, label: KIND_LABEL[k] }))}
      />
      <TabPanel label={KIND_LABEL[tab]}>
        <RequestQueue key={tab} kind={tab} />
      </TabPanel>
    </>
  );
}

function RequestQueue({ kind }: { kind: Kind }) {
  const { user } = useAuth();
  const src = SOURCES[kind];
  const list = useList(src.list, { filters: { status: "PENDING", actionable: true } as Filters, sortBy: src.sortBy, sortOrder: "asc" });
  const [decision, setDecision] = useState<{ request: AnyRequest; decision: "approve" | "reject" } | null>(null);
  const isHr = user?.role === "HR";

  const columns: Column<AnyRequest>[] = [
    {
      key: "emp",
      header: "Employee",
      primary: true,
      render: (r) => (
        <Link to={`/app/employees/${r.employeeId.id}`} className="rounded focus-ring">
          <PersonCell name={fullName(r.employeeId)} sub={r.employeeId.code} src={r.employeeId.photoUrl} />
        </Link>
      ),
    },
    { key: "what", header: "Request", render: (r) => requestSummary(kind, r) },
    { key: "dates", header: "Dates", render: (r) => requestDates(r) },
    { key: "reason", header: "Reason", render: (r) => <span className="line-clamp-2 max-w-xs">{r.reason}</span>, hideOnMobile: true },
    { key: "applied", header: "Applied", sortKey: "createdAt", render: (r) => formatDateTime(r.createdAt), hideOnMobile: true },
    { key: "status", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "text-right",
      render: (r) =>
        r.status === "PENDING" && r.employeeId.id !== user?.employeeId ? (
          <div className="flex justify-end gap-2">
            <Button size="sm" onClick={() => setDecision({ request: r, decision: "approve" })} icon={<Check className="h-4 w-4" aria-hidden="true" />} aria-label={`Approve request from ${fullName(r.employeeId)}`}>
              Approve
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setDecision({ request: r, decision: "reject" })} icon={<X className="h-4 w-4" aria-hidden="true" />} aria-label={`Reject request from ${fullName(r.employeeId)}`}>
              Reject
            </Button>
          </div>
        ) : r.decidedBy ? (
          <span className="text-xs text-fg-muted">by {r.decidedBy.name}</span>
        ) : null,
    },
  ];

  return (
    <Card>
      <div className="flex flex-wrap gap-3 border-b border-border p-4">
        <Field label="Status" className="w-full sm:w-48">
          <Select
            value={list.filters.status}
            onChange={(e) => list.setFilter("status", e.target.value as Filters["status"])}
            placeholder="Any status"
            options={["PENDING", "APPROVED", "REJECTED", "CANCELLED"].map((s) => ({ value: s, label: s[0] + s.slice(1).toLowerCase() }))}
          />
        </Field>
        {isHr && (
          <Field label="Show" className="w-full sm:w-56">
            <Select
              value={list.filters.actionable ? "mine" : "all"}
              onChange={(e) => list.setFilter("actionable", e.target.value === "mine")}
              options={[
                { value: "mine", label: "Requests I can decide" },
                { value: "all", label: "All requests in company" },
              ]}
            />
          </Field>
        )}
      </div>
      <Table
        caption={`${KIND_LABEL[kind]} requests`}
        columns={columns}
        rows={list.rows}
        rowKey={(r) => r.id}
        loading={list.loading}
        error={list.error}
        onRetry={list.reload}
        sort={list.sort}
        onSortChange={list.setSort}
        empty={<EmptyState title={list.filters.status === "PENDING" ? "Nothing waiting for you" : "No requests found"} description="New requests from your team appear here." />}
      />
      <Pagination meta={list.meta} onPage={list.setPage} />
      {decision && (
        <DecisionModal
          kind={kind}
          request={decision.request}
          decision={decision.decision}
          onClose={() => setDecision(null)}
          onDecide={async (note) => {
            await (decision.decision === "approve" ? src.approve : src.reject)(decision.request.id, note);
            list.reload();
          }}
        />
      )}
    </Card>
  );
}
