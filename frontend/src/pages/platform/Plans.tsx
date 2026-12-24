import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  CardHeader,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Pagination,
  Select,
  StatusBadge,
  Table,
  Textarea,
  useToast,
  type Column,
} from "../../design-system";
import { api, type CompanySubscription, type Plan } from "../../lib/api";
import { formatDate, formatMoney } from "../../lib/format";
import { errorMessage, fieldErrors } from "../../lib/hooks";
import { useList } from "../../lib/useList";

export default function Plans() {
  const toast = useToast();
  const plans = useList(api.subscriptions.plans, { filters: {}, sortBy: "price", sortOrder: "asc", pageSize: 50 });
  const subs = useList(api.subscriptions.list, { filters: { active: undefined as boolean | undefined, search: "" }, sortBy: "endDate", sortOrder: "asc" });
  const [editing, setEditing] = useState<Plan | "new" | null>(null);
  const [deleting, setDeleting] = useState<Plan | null>(null);
  const [cancelling, setCancelling] = useState<CompanySubscription | null>(null);
  const [pending, setPending] = useState(false);

  const act = async (fn: () => Promise<unknown>, ok: string, done: () => void) => {
    setPending(true);
    try {
      await fn();
      toast.success(ok);
      done();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setPending(false);
    }
  };

  const planCols: Column<Plan>[] = [
    { key: "title", header: "Plan", primary: true, render: (p) => <span className="font-medium">{p.title}</span> },
    { key: "price", header: "Price", sortKey: "price", render: (p) => `${formatMoney(p.finalPrice)} / ${p.duration === "YEARLY" ? "year" : "month"}${p.discountPercent ? ` (${p.discountPercent}% off)` : ""}` },
    { key: "max", header: "Employees", render: (p) => `Up to ${p.maxEmployees}` },
    { key: "status", header: "Status", render: (p) => <StatusBadge status={p.isActive ? "ACTIVE" : "INACTIVE"} /> },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "text-right",
      render: (p) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditing(p)} aria-label={`Edit ${p.title}`}>
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 text-danger" onClick={() => setDeleting(p)} aria-label={`Delete ${p.title}`}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      ),
    },
  ];
  const subCols: Column<CompanySubscription>[] = [
    { key: "company", header: "Company", primary: true, render: (s) => <span className="font-medium">{typeof s.companyId === "string" ? s.companyId : s.companyId.name}</span> },
    { key: "plan", header: "Plan", render: (s) => s.planTitle },
    { key: "period", header: "Period", sortKey: "endDate", render: (s) => `${formatDate(s.startDate)} – ${formatDate(s.endDate)}` },
    { key: "amount", header: "Amount", render: (s) => formatMoney(s.amount), hideOnMobile: true },
    { key: "status", header: "Status", render: (s) => <StatusBadge status={s.status === "ACTIVE" && s.endDate < new Date().toISOString() ? "INACTIVE" : s.status} /> },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "text-right",
      render: (s) =>
        s.status === "ACTIVE" && (
          <Button size="sm" variant="secondary" onClick={() => setCancelling(s)}>
            Cancel
          </Button>
        ),
    },
  ];

  return (
    <>
      <PageHeader title="Plans & subscriptions" actions={<Button onClick={() => setEditing("new")} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>New plan</Button>} />
      <div className="space-y-6">
        <Card aria-labelledby="plans">
          <CardHeader id="plans" title="Plans" />
          <Table caption="Subscription plans" columns={planCols} rows={plans.rows} rowKey={(p) => p.id} loading={plans.loading} error={plans.error} onRetry={plans.reload} sort={plans.sort} onSortChange={plans.setSort} empty={<EmptyState title="No plans yet" />} />
        </Card>
        <Card aria-labelledby="subs">
          <CardHeader id="subs" title="Company subscriptions" />
          <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-[1fr_auto]">
            <Field label="Search by company" hideLabel>
              <Input type="search" placeholder="Search by company" value={subs.filters.search} onChange={(e) => subs.setFilter("search", e.target.value)} />
            </Field>
            <Field label="Status" hideLabel>
              <Select
                value={subs.filters.active === undefined ? "" : String(subs.filters.active)}
                onChange={(e) => subs.setFilter("active", e.target.value === "" ? undefined : e.target.value === "true")}
                placeholder="All"
                options={[{ value: "true", label: "Active" }, { value: "false", label: "Expired or cancelled" }]}
              />
            </Field>
          </div>
          <Table caption="Company subscriptions" columns={subCols} rows={subs.rows} rowKey={(s) => s.id} loading={subs.loading} error={subs.error} onRetry={subs.reload} sort={subs.sort} onSortChange={subs.setSort} empty={<EmptyState title="No subscriptions found" />} />
          <Pagination meta={subs.meta} onPage={subs.setPage} />
        </Card>
      </div>
      {editing && <PlanModal plan={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} onSaved={() => (setEditing(null), plans.reload())} />}
      <ConfirmDialog
        open={!!deleting}
        title="Delete plan?"
        message={`Delete ${deleting?.title}? Plans that companies have bought are retired instead, so history is kept.`}
        confirmLabel="Delete"
        pending={pending}
        onConfirm={() => deleting && act(() => api.subscriptions.deletePlan(deleting.id), "Plan removed", () => (setDeleting(null), plans.reload()))}
        onClose={() => setDeleting(null)}
      />
      <ConfirmDialog
        open={!!cancelling}
        title="Cancel subscription?"
        message="The company keeps its data but loses this plan immediately."
        confirmLabel="Cancel subscription"
        pending={pending}
        onConfirm={() => cancelling && act(() => api.subscriptions.cancel(cancelling.id), "Subscription cancelled", () => (setCancelling(null), subs.reload()))}
        onClose={() => setCancelling(null)}
      />
    </>
  );
}

function PlanModal({ plan, onClose, onSaved }: { plan?: Plan; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({
    title: plan?.title ?? "",
    description: plan?.description ?? "",
    maxEmployees: String(plan?.maxEmployees ?? 50),
    price: String(plan?.price ?? ""),
    discountPercent: String(plan?.discountPercent ?? 0),
    duration: plan?.duration ?? ("MONTHLY" as Plan["duration"]),
    isActive: plan?.isActive ?? true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = async () => {
    const e: Record<string, string> = {};
    if (f.title.trim().length < 2) e.title = "Title must be at least 2 characters";
    const max = Number(f.maxEmployees);
    const price = Number(f.price);
    const disc = Number(f.discountPercent);
    if (!Number.isInteger(max) || max < 1) e.maxEmployees = "Enter a whole number above 0";
    if (f.price === "" || Number.isNaN(price) || price < 0) e.price = "Enter a price";
    if (Number.isNaN(disc) || disc < 0 || disc > 100) e.discountPercent = "Enter 0 to 100";
    setErrors(e);
    if (Object.keys(e).length) return;
    setPending(true);
    try {
      const body = { title: f.title.trim(), description: f.description.trim(), maxEmployees: max, price, discountPercent: disc, duration: f.duration, isActive: f.isActive };
      await (plan ? api.subscriptions.updatePlan(plan.id, body) : api.subscriptions.createPlan(body));
      toast.success(plan ? "Plan updated" : "Plan created");
      onSaved();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setPending(false);
    }
  };
  return (
    <Modal open onClose={onClose} title={plan ? "Edit plan" : "New plan"} onSubmit={submit} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={pending}>Save</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Title" error={errors.title} required className="sm:col-span-2">
          <Input value={f.title} onChange={set("title")} />
        </Field>
        <Field label="Description" className="sm:col-span-2">
          <Textarea value={f.description} onChange={set("description")} rows={2} />
        </Field>
        <Field label="Billing period">
          <Select value={f.duration} onChange={(e) => setF({ ...f, duration: e.target.value as Plan["duration"] })} options={[{ value: "MONTHLY", label: "Monthly" }, { value: "YEARLY", label: "Yearly" }]} />
        </Field>
        <Field label="Employee limit" error={errors.maxEmployees} required>
          <Input type="number" min={1} inputMode="numeric" value={f.maxEmployees} onChange={set("maxEmployees")} />
        </Field>
        <Field label="Price" error={errors.price} required>
          <Input type="number" min={0} step="0.01" inputMode="decimal" value={f.price} onChange={set("price")} />
        </Field>
        <Field label="Discount (%)" error={errors.discountPercent}>
          <Input type="number" min={0} max={100} inputMode="decimal" value={f.discountPercent} onChange={set("discountPercent")} />
        </Field>
        <Checkbox label="Available for purchase" checked={f.isActive} onChange={(e) => setF({ ...f, isActive: e.target.checked })} className="sm:col-span-2" />
      </div>
    </Modal>
  );
}
