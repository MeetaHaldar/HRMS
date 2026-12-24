import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Building2, Pencil, Plus } from "lucide-react";
import {
  Avatar,
  Button,
  Card,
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
  useToast,
  type Column,
} from "../../design-system";
import { api, type Company } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { errorMessage, fieldErrors, useAsync } from "../../lib/hooks";
import { useList } from "../../lib/useList";
import { PASSWORD_HINT, passwordProblem } from "../auth/ResetPassword";

export default function Companies() {
  const [params] = useSearchParams();
  const list = useList(api.companies.list, { filters: { search: params.get("search") ?? "", isActive: undefined as boolean | undefined }, sortBy: "createdAt", sortOrder: "desc" });
  const [editing, setEditing] = useState<Company | "new" | null>(null);
  const [subscribing, setSubscribing] = useState<Company | null>(null);

  const columns: Column<Company>[] = [
    {
      key: "name",
      header: "Company",
      sortKey: "name",
      primary: true,
      render: (c) => (
        <span className="flex items-center gap-3">
          <Avatar name={c.name} src={c.logoUrl} size="sm" />
          <span>
            <span className="block font-medium text-fg">{c.name}</span>
            <span className="block text-xs text-fg-muted">{c.subdomain}</span>
          </span>
        </span>
      ),
    },
    { key: "email", header: "Contact", render: (c) => c.email, hideOnMobile: true },
    { key: "emps", header: "Employees", render: (c) => `${c.employeeCount ?? 0} / ${c.maxEmployees}` },
    { key: "plan", header: "Plan", render: (c) => (c.subscription ? `${c.subscription.planTitle} · until ${formatDate(c.subscription.endDate)}` : <span className="text-fg-muted">None</span>) },
    { key: "status", header: "Status", render: (c) => <StatusBadge status={c.isActive ? "ACTIVE" : "INACTIVE"} /> },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "text-right",
      render: (c) => (
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="secondary" onClick={() => setSubscribing(c)} aria-label={`Change plan for ${c.name}`}>
            Plan
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`}>
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Companies" description="Every organisation on the platform." actions={<Button onClick={() => setEditing("new")} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>Register company</Button>} />
      <Card>
        <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-[1fr_auto]">
          <Field label="Search companies" hideLabel>
            <Input type="search" placeholder="Search by name, subdomain or email" value={list.filters.search} onChange={(e) => list.setFilter("search", e.target.value)} />
          </Field>
          <Field label="Status" hideLabel>
            <Select
              value={list.filters.isActive === undefined ? "" : String(list.filters.isActive)}
              onChange={(e) => list.setFilter("isActive", e.target.value === "" ? undefined : e.target.value === "true")}
              placeholder="Any status"
              options={[{ value: "true", label: "Active" }, { value: "false", label: "Inactive" }]}
            />
          </Field>
        </div>
        <Table
          caption="Companies"
          columns={columns}
          rows={list.rows}
          rowKey={(c) => c.id}
          loading={list.loading}
          error={list.error}
          onRetry={list.reload}
          sort={list.sort}
          onSortChange={list.setSort}
          empty={<EmptyState icon={<Building2 className="h-6 w-6" />} title="No companies found" />}
        />
        <Pagination meta={list.meta} onPage={list.setPage} />
      </Card>
      {editing && <CompanyModal company={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} onSaved={() => (setEditing(null), list.reload())} />}
      {subscribing && <SubscribeModal company={subscribing} onClose={() => setSubscribing(null)} onSaved={() => (setSubscribing(null), list.reload())} />}
    </>
  );
}

function CompanyModal({ company, onClose, onSaved }: { company?: Company; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({
    name: company?.name ?? "",
    subdomain: company?.subdomain ?? "",
    email: company?.email ?? "",
    city: company?.city ?? "",
    country: company?.country ?? "",
    maxEmployees: String(company?.maxEmployees ?? 50),
    isActive: company?.isActive ?? true,
    adminName: "",
    adminEmail: "",
    adminPassword: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const submit = async () => {
    const e: Record<string, string> = {};
    if (f.name.trim().length < 2) e.name = "Name must be at least 2 characters";
    if (!company && !/^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])?$/.test(f.subdomain.trim().toLowerCase())) e.subdomain = "Lowercase letters, digits and hyphens";
    if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = "Enter a valid email";
    const max = Number(f.maxEmployees);
    if (!Number.isInteger(max) || max < 1) e.maxEmployees = "Enter a whole number above 0";
    if (!company) {
      if (f.adminName.trim().length < 2) e["admin.name"] = "Enter the admin's name";
      if (!/^\S+@\S+\.\S+$/.test(f.adminEmail)) e["admin.email"] = "Enter a valid email";
      const p = passwordProblem(f.adminPassword);
      if (p) e["admin.password"] = p;
    }
    setErrors(e);
    if (Object.keys(e).length) return;
    if (company?.isActive && !f.isActive && !confirmDeactivate) return setConfirmDeactivate(true);
    setPending(true);
    try {
      const base = { name: f.name.trim(), email: f.email.trim(), city: f.city.trim() || null, country: f.country.trim() || null, maxEmployees: max };
      if (company) await api.companies.update(company.id, { ...base, isActive: f.isActive });
      else await api.companies.create({ ...base, subdomain: f.subdomain.trim().toLowerCase(), admin: { name: f.adminName.trim(), email: f.adminEmail.trim(), password: f.adminPassword } });
      toast.success(company ? "Company updated" : "Company registered");
      onSaved();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setPending(false);
      setConfirmDeactivate(false);
    }
  };

  return (
    <>
      <Modal
        open
        size="lg"
        onClose={onClose}
        title={company ? `Edit ${company.name}` : "Register company"}
        onSubmit={submit}
        footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={pending}>Save</Button></>}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Company name" error={errors.name} required>
            <Input value={f.name} onChange={set("name")} />
          </Field>
          <Field label="Subdomain" hint={company ? "Cannot be changed" : "e.g. acme"} error={errors.subdomain} required>
            <Input value={f.subdomain} onChange={set("subdomain")} disabled={!!company} />
          </Field>
          <Field label="Contact email" error={errors.email} required>
            <Input type="email" value={f.email} onChange={set("email")} />
          </Field>
          <Field label="Employee limit" error={errors.maxEmployees} required>
            <Input type="number" min={1} inputMode="numeric" value={f.maxEmployees} onChange={set("maxEmployees")} />
          </Field>
          <Field label="City" error={errors.city}>
            <Input value={f.city} onChange={set("city")} />
          </Field>
          <Field label="Country" error={errors.country}>
            <Input value={f.country} onChange={set("country")} />
          </Field>
          {company && <Checkbox label="Active (users can sign in)" checked={f.isActive} onChange={(e) => setF({ ...f, isActive: e.target.checked })} className="sm:col-span-2" />}
        </div>
        {!company && (
          <fieldset className="mt-6 grid gap-4 sm:grid-cols-2">
            <legend className="mb-2 text-sm font-semibold text-fg">HR administrator</legend>
            <Field label="Name" error={errors["admin.name"]} required>
              <Input value={f.adminName} onChange={set("adminName")} />
            </Field>
            <Field label="Email" error={errors["admin.email"]} required>
              <Input type="email" value={f.adminEmail} onChange={set("adminEmail")} autoComplete="off" />
            </Field>
            <Field label="Temporary password" hint={PASSWORD_HINT} error={errors["admin.password"]} required className="sm:col-span-2">
              <Input type="password" value={f.adminPassword} onChange={set("adminPassword")} autoComplete="new-password" />
            </Field>
          </fieldset>
        )}
      </Modal>
      <ConfirmDialog
        open={confirmDeactivate}
        title="Deactivate company?"
        message="Users of this company will no longer be able to sign in. Data is kept."
        confirmLabel="Deactivate"
        pending={pending}
        onConfirm={submit}
        onClose={() => setConfirmDeactivate(false)}
      />
    </>
  );
}

function SubscribeModal({ company, onClose, onSaved }: { company: Company; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const plans = useAsync(() => api.subscriptions.plans({ isActive: true, pageSize: 100, sortBy: "price", sortOrder: "asc" }), []);
  const [planId, setPlanId] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const submit = async () => {
    if (!planId) return setError("Choose a plan");
    setPending(true);
    try {
      await api.subscriptions.assign({ companyId: company.id, planId, startDate });
      toast.success(`${company.name} subscribed`);
      onSaved();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setPending(false);
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={`Subscribe ${company.name}`}
      description={company.subscription ? `Current: ${company.subscription.planTitle} until ${formatDate(company.subscription.endDate)}` : "No active plan"}
      onSubmit={submit}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={pending}>Subscribe</Button></>}
    >
      <div className="space-y-4">
        <Field label="Plan" error={error} required>
          <Select
            value={planId}
            onChange={(e) => (setPlanId(e.target.value), setError(""))}
            placeholder="Choose a plan"
            options={(plans.data?.data ?? []).map((p) => ({ value: p.id, label: `${p.title} · ${p.maxEmployees} employees · ${p.duration === "YEARLY" ? "yearly" : "monthly"}` }))}
          />
        </Field>
        <Field label="Start date" required>
          <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}
