import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Eye, Pencil, Plus, Trash2 } from "lucide-react";
import {
  Badge,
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
  SkeletonBlock,
  Table,
  TabPanel,
  Tabs,
  Textarea,
  useToast,
  type Column,
} from "../../design-system";
import { api, type CalculationType, type ComponentKind, type SalaryComponent, type SalaryTemplate, type SalaryTemplateDetail } from "../../lib/api";
import { formatMoney } from "../../lib/format";
import { errorMessage, fieldErrors, useAsync } from "../../lib/hooks";
import { useList } from "../../lib/useList";

const KINDS: { id: ComponentKind; label: string }[] = [
  { id: "EARNING", label: "Earnings" },
  { id: "DEDUCTION", label: "Deductions" },
  { id: "BENEFIT", label: "Benefits" },
  { id: "REIMBURSEMENT", label: "Reimbursements" },
];
const CALC: Record<CalculationType, string> = { FIXED: "Fixed amount", PERCENT_OF_CTC: "% of CTC", PERCENT_OF_BASIC: "% of basic" };
const describe = (c: SalaryComponent) => (c.calculationType === "FIXED" ? `${formatMoney(c.value)} / month` : `${c.value}${CALC[c.calculationType].replace("% ", "% ")}`);

export default function SalarySetup() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "templates" ? "templates" : "components";
  return (
    <>
      <PageHeader title="Salary setup" description="Define pay components and combine them into salary templates." />
      <Tabs
        label="Salary setup"
        value={tab}
        onChange={(t) => setParams(t === "components" ? {} : { tab: t }, { replace: true })}
        tabs={[
          { id: "components", label: "Components" },
          { id: "templates", label: "Templates" },
        ]}
      />
      <TabPanel label={tab === "components" ? "Components" : "Templates"}>{tab === "components" ? <Components /> : <Templates />}</TabPanel>
    </>
  );
}

function useConfirmDelete(fn: (id: string) => Promise<unknown>, done: () => void) {
  const toast = useToast();
  const [target, setTarget] = useState<{ id: string; name: string } | null>(null);
  const [pending, setPending] = useState(false);
  return {
    target,
    setTarget,
    pending,
    confirm: async () => {
      if (!target) return;
      setPending(true);
      try {
        await fn(target.id);
        toast.success(`${target.name} deleted`);
        setTarget(null);
        done();
      } catch (e) {
        toast.error(errorMessage(e));
      } finally {
        setPending(false);
      }
    },
  };
}

function Components() {
  const [kind, setKind] = useState<ComponentKind>("EARNING");
  const list = useList(api.salary.components, { filters: { kind }, sortBy: "name", sortOrder: "asc", pageSize: 50 });
  const [editing, setEditing] = useState<SalaryComponent | "new" | null>(null);
  const del = useConfirmDelete(api.salary.deleteComponent, list.reload);

  const columns: Column<SalaryComponent>[] = [
    {
      key: "name",
      header: "Name",
      sortKey: "name",
      primary: true,
      render: (c) => (
        <span className="font-medium">
          {c.name} {c.isBasic && <Badge tone="primary">Basic</Badge>}
        </span>
      ),
    },
    { key: "code", header: "Code", sortKey: "code", render: (c) => <span className="font-mono text-xs">{c.code}</span> },
    { key: "calc", header: "Calculation", render: describe },
    { key: "payslip", header: "On payslip", render: (c) => (c.showInPayslip ? c.nameInPayslip || c.name : "Hidden"), hideOnMobile: true },
    { key: "status", header: "Status", render: (c) => <Badge tone={c.isActive ? "success" : "neutral"}>{c.isActive ? "Active" : "Inactive"}</Badge> },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "text-right",
      render: (c) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`}>
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 text-danger" onClick={() => del.setTarget(c)} aria-label={`Delete ${c.name}`}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <Card>
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border p-4">
        <Field label="Component type" className="w-full sm:w-56">
          <Select
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as ComponentKind);
              list.setFilter("kind", e.target.value as ComponentKind);
            }}
            options={KINDS.map((k) => ({ value: k.id, label: k.label }))}
          />
        </Field>
        <Button onClick={() => setEditing("new")} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
          Add component
        </Button>
      </div>
      <Table
        caption={`${KINDS.find((k) => k.id === kind)?.label} components`}
        columns={columns}
        rows={list.rows}
        rowKey={(c) => c.id}
        loading={list.loading}
        error={list.error}
        onRetry={list.reload}
        sort={list.sort}
        onSortChange={list.setSort}
        empty={<EmptyState title="No components of this type" action={<Button onClick={() => setEditing("new")}>Add component</Button>} />}
      />
      <Pagination meta={list.meta} onPage={list.setPage} />
      {editing && <ComponentModal component={editing === "new" ? undefined : editing} kind={kind} onClose={() => setEditing(null)} onSaved={() => (setEditing(null), list.reload())} />}
      <ConfirmDialog
        open={!!del.target}
        title="Delete component?"
        message={`Delete ${del.target?.name}? Components used by a template cannot be deleted.`}
        confirmLabel="Delete"
        pending={del.pending}
        onConfirm={del.confirm}
        onClose={() => del.setTarget(null)}
      />
    </Card>
  );
}

function ComponentModal({ component, kind, onClose, onSaved }: { component?: SalaryComponent; kind: ComponentKind; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({
    kind: component?.kind ?? kind,
    name: component?.name ?? "",
    code: component?.code ?? "",
    nameInPayslip: component?.nameInPayslip ?? "",
    calculationType: component?.calculationType ?? ("FIXED" as CalculationType),
    value: String(component?.value ?? ""),
    isBasic: component?.isBasic ?? false,
    showInPayslip: component?.showInPayslip ?? true,
    employerContribution: component?.employerContribution ?? false,
    isActive: component?.isActive ?? true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  const submit = async () => {
    const e: Record<string, string> = {};
    if (f.name.trim().length < 2) e.name = "Name must be at least 2 characters";
    if (!/^[A-Za-z0-9_-]{1,20}$/.test(f.code.trim())) e.code = "Use up to 20 letters, digits, _ or -";
    const v = Number(f.value);
    if (f.value === "" || Number.isNaN(v) || v < 0) e.value = "Enter a positive number";
    else if (f.calculationType !== "FIXED" && v > 100) e.value = "A percentage cannot exceed 100";
    setErrors(e);
    if (Object.keys(e).length) return;
    setPending(true);
    try {
      const body = {
        name: f.name.trim(),
        code: f.code.trim(),
        nameInPayslip: f.nameInPayslip.trim() || null,
        calculationType: f.calculationType,
        value: v,
        showInPayslip: f.showInPayslip,
        employerContribution: f.employerContribution,
        isActive: f.isActive,
      };
      if (component) await api.salary.updateComponent(component.id, body);
      else await api.salary.createComponent({ ...body, kind: f.kind, isBasic: f.isBasic });
      toast.success(component ? "Component updated" : "Component created");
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
      title={component ? `Edit ${component.name}` : "Add salary component"}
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
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Type" className="sm:col-span-2">
          <Select value={f.kind} disabled={!!component} onChange={(e) => setF({ ...f, kind: e.target.value as ComponentKind })} options={KINDS.map((k) => ({ value: k.id, label: k.label }))} />
        </Field>
        <Field label="Name" error={errors.name} required>
          <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label="Code" error={errors.code} required>
          <Input value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} />
        </Field>
        <Field label="Calculation" error={errors.calculationType}>
          <Select value={f.calculationType} onChange={(e) => setF({ ...f, calculationType: e.target.value as CalculationType })} options={Object.entries(CALC).map(([value, label]) => ({ value, label }))} />
        </Field>
        <Field label={f.calculationType === "FIXED" ? "Monthly amount" : "Percentage"} error={errors.value} required>
          <Input type="number" min={0} step="0.01" inputMode="decimal" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} />
        </Field>
        <Field label="Name on payslip" hint="Defaults to the name" className="sm:col-span-2">
          <Input value={f.nameInPayslip} onChange={(e) => setF({ ...f, nameInPayslip: e.target.value })} />
        </Field>
        <div className="space-y-2 sm:col-span-2">
          {f.kind === "EARNING" && !component && <Checkbox label="This is the basic salary" checked={f.isBasic} onChange={(e) => setF({ ...f, isBasic: e.target.checked })} />}
          <Checkbox label="Show on payslip" checked={f.showInPayslip} onChange={(e) => setF({ ...f, showInPayslip: e.target.checked })} />
          {f.kind === "BENEFIT" && <Checkbox label="Include employer contribution" checked={f.employerContribution} onChange={(e) => setF({ ...f, employerContribution: e.target.checked })} />}
          <Checkbox label="Active" checked={f.isActive} onChange={(e) => setF({ ...f, isActive: e.target.checked })} />
        </div>
      </div>
    </Modal>
  );
}

function Templates() {
  const list = useList(api.salary.templates, { filters: { search: "" }, sortBy: "name", sortOrder: "asc" });
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const del = useConfirmDelete(api.salary.deleteTemplate, list.reload);

  const columns: Column<SalaryTemplate>[] = [
    { key: "name", header: "Template", sortKey: "name", primary: true, render: (t) => <span className="font-medium">{t.name}</span> },
    { key: "ctc", header: "Annual CTC", sortKey: "annualCtc", render: (t) => formatMoney(t.annualCtc), className: "tabular-nums" },
    { key: "count", header: "Components", render: (t) => t.componentIds.length },
    { key: "emps", header: "Employees", render: (t) => t.employeeCount ?? 0 },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "text-right",
      render: (t) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setViewing(t.id)} aria-label={`View breakdown of ${t.name}`}>
            <Eye className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditing(t.id)} aria-label={`Edit ${t.name}`}>
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 text-danger" onClick={() => del.setTarget(t)} aria-label={`Delete ${t.name}`}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <Card>
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border p-4">
        <Field label="Search templates" hideLabel className="w-full sm:w-72">
          <Input type="search" placeholder="Search templates" value={list.filters.search} onChange={(e) => list.setFilter("search", e.target.value)} />
        </Field>
        <Button onClick={() => setEditing("new")} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
          New template
        </Button>
      </div>
      <Table
        caption="Salary templates"
        columns={columns}
        rows={list.rows}
        rowKey={(t) => t.id}
        loading={list.loading}
        error={list.error}
        onRetry={list.reload}
        sort={list.sort}
        onSortChange={list.setSort}
        empty={<EmptyState title="No salary templates yet" action={<Button onClick={() => setEditing("new")}>New template</Button>} />}
      />
      <Pagination meta={list.meta} onPage={list.setPage} />
      {editing && <TemplateModal id={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} onSaved={() => (setEditing(null), list.reload())} />}
      {viewing && <BreakdownModal id={viewing} onClose={() => setViewing(null)} />}
      <ConfirmDialog
        open={!!del.target}
        title="Delete template?"
        message={`Delete ${del.target?.name}? Templates assigned to employees cannot be deleted.`}
        confirmLabel="Delete"
        pending={del.pending}
        onConfirm={del.confirm}
        onClose={() => del.setTarget(null)}
      />
    </Card>
  );
}

export function BreakdownTable({ b }: { b: SalaryTemplateDetail["breakdown"] }) {
  const section = (title: string, lines: { name: string; amount: number }[], total?: number) =>
    lines.length > 0 && (
      <tbody>
        <tr>
          <th scope="rowgroup" colSpan={2} className="pt-3 text-left text-xs font-semibold uppercase tracking-wide text-fg-muted">
            {title}
          </th>
        </tr>
        {lines.map((l, i) => (
          <tr key={i} className="border-b border-border">
            <td className="py-1.5 text-fg">{l.name}</td>
            <td className="py-1.5 text-right tabular-nums text-fg">{formatMoney(l.amount)}</td>
          </tr>
        ))}
        {total !== undefined && (
          <tr>
            <td className="py-1.5 font-medium text-fg">Total {title.toLowerCase()}</td>
            <td className="py-1.5 text-right font-medium tabular-nums text-fg">{formatMoney(total)}</td>
          </tr>
        )}
      </tbody>
    );
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">Monthly salary breakdown</caption>
      {section("Earnings", b.earnings, b.grossEarnings)}
      {section("Deductions", b.deductions, b.totalDeductions)}
      {section("Benefits", b.benefits, b.totalBenefits)}
      {section("Reimbursements", b.reimbursements, b.totalReimbursements)}
      <tfoot>
        <tr className="border-t-2 border-border-strong">
          <th scope="row" className="pt-2 text-left text-base font-semibold text-fg">
            Net pay (monthly)
          </th>
          <td className="pt-2 text-right text-base font-semibold tabular-nums text-fg">{formatMoney(b.netPay)}</td>
        </tr>
      </tfoot>
    </table>
  );
}

function BreakdownModal({ id, onClose }: { id: string; onClose: () => void }) {
  const t = useAsync(() => api.salary.template(id), [id]);
  return (
    <Modal open onClose={onClose} title={t.data?.name ?? "Template"} description={t.data && `Annual CTC ${formatMoney(t.data.annualCtc)} · monthly ${formatMoney(t.data.breakdown.monthlyCtc)}`}>
      {!t.data ? (
        <SkeletonBlock lines={6} />
      ) : (
        <>
          {t.data.breakdown.overAllocatedBy > 0 && (
            <p role="alert" className="mb-3 rounded border border-danger/40 bg-danger-soft px-3 py-2 text-sm text-danger">
              Earnings and benefits exceed the monthly CTC by {formatMoney(t.data.breakdown.overAllocatedBy)}.
            </p>
          )}
          <BreakdownTable b={t.data.breakdown} />
        </>
      )}
    </Modal>
  );
}

function TemplateModal({ id, onClose, onSaved }: { id?: string; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const existing = useAsync(() => (id ? api.salary.template(id) : Promise.resolve(undefined)), [id]);
  const components = useAsync(() => api.salary.components({ isActive: true, pageSize: 100, sortBy: "name", sortOrder: "asc" }), []);
  const [f, setF] = useState<{ name: string; description: string; annualCtc: string; componentIds: string[] } | null>(id ? null : { name: "", description: "", annualCtc: "", componentIds: [] });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  if (id && existing.data && !f) {
    setF({ name: existing.data.name, description: existing.data.description, annualCtc: String(existing.data.annualCtc), componentIds: existing.data.components.map((c) => c.id) });
  }

  const submit = async () => {
    if (!f) return;
    const e: Record<string, string> = {};
    if (f.name.trim().length < 2) e.name = "Name must be at least 2 characters";
    const ctc = Number(f.annualCtc);
    if (!f.annualCtc || Number.isNaN(ctc) || ctc < 0) e.annualCtc = "Enter the annual CTC";
    setErrors(e);
    if (Object.keys(e).length) return;
    setPending(true);
    try {
      const body = { name: f.name.trim(), description: f.description.trim(), annualCtc: ctc, componentIds: f.componentIds };
      await (id ? api.salary.updateTemplate(id, body) : api.salary.createTemplate(body));
      toast.success(id ? "Template updated" : "Template created");
      onSaved();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setPending(false);
    }
  };

  const toggle = (cid: string, on: boolean) => f && setF({ ...f, componentIds: on ? [...f.componentIds, cid] : f.componentIds.filter((x) => x !== cid) });

  return (
    <Modal
      open
      size="lg"
      onClose={onClose}
      title={id ? "Edit salary template" : "New salary template"}
      onSubmit={submit}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={pending} disabled={!f}>
            Save template
          </Button>
        </>
      }
    >
      {!f || !components.data ? (
        <SkeletonBlock lines={6} />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" error={errors.name} required>
              <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            </Field>
            <Field label="Annual CTC" error={errors.annualCtc} required>
              <Input type="number" min={0} inputMode="decimal" value={f.annualCtc} onChange={(e) => setF({ ...f, annualCtc: e.target.value })} />
            </Field>
          </div>
          <Field label="Description">
            <Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} rows={2} />
          </Field>
          <p className="text-sm text-fg-muted">Earnings that do not add up to the monthly CTC are shown as a special allowance.</p>
          {KINDS.map((k) => {
            const items = components.data!.data.filter((c) => c.kind === k.id);
            if (!items.length) return null;
            return (
              <fieldset key={k.id} className="rounded border border-border p-3">
                <legend className="px-1 text-sm font-semibold text-fg">{k.label}</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {items.map((c) => (
                    <Checkbox key={c.id} label={`${c.name} · ${describe(c)}`} checked={f.componentIds.includes(c.id)} onChange={(e) => toggle(c.id, e.target.checked)} />
                  ))}
                </div>
              </fieldset>
            );
          })}
          {components.data.data.length === 0 && <EmptyState title="No active components" description="Create salary components first." />}
        </div>
      )}
    </Modal>
  );
}
