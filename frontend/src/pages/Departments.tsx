import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Pencil, Plus, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Pagination,
  Select,
  Table,
  TabPanel,
  Tabs,
  Textarea,
  useToast,
  type Column,
} from "../design-system";
import { api, type Department, type Designation } from "../lib/api";
import { errorMessage, fieldErrors, useAsync } from "../lib/hooks";
import { useList } from "../lib/useList";

export default function Departments() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "designations" ? "designations" : "departments";
  return (
    <>
      <PageHeader title="Departments" description="Organise people into departments and job titles." />
      <Tabs
        label="Organisation structure"
        value={tab}
        onChange={(t) => setParams(t === "departments" ? {} : { tab: t }, { replace: true })}
        tabs={[
          { id: "departments", label: "Departments" },
          { id: "designations", label: "Designations" },
        ]}
      />
      <TabPanel label={tab === "departments" ? "Departments" : "Designations"}>{tab === "departments" ? <DepartmentsTab /> : <DesignationsTab />}</TabPanel>
    </>
  );
}

function RowActions({ label, onEdit, onDelete }: { label: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="flex justify-end gap-1">
      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onEdit} aria-label={`Edit ${label}`}>
        <Pencil className="h-4 w-4" aria-hidden="true" />
      </Button>
      <Button variant="ghost" size="icon" className="h-8 w-8 text-danger" onClick={onDelete} aria-label={`Delete ${label}`}>
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </Button>
    </div>
  );
}

function useDelete(remove: (id: string) => Promise<unknown>, onDone: () => void) {
  const toast = useToast();
  const [target, setTarget] = useState<{ id: string; name: string } | null>(null);
  const [pending, setPending] = useState(false);
  const confirm = async () => {
    if (!target) return;
    setPending(true);
    try {
      await remove(target.id);
      toast.success(`${target.name} deleted`);
      setTarget(null);
      onDone();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setPending(false);
    }
  };
  return { target, setTarget, pending, confirm };
}

function DepartmentsTab() {
  const list = useList(api.departments.list, { filters: { search: "" }, sortBy: "name", sortOrder: "asc" });
  const [editing, setEditing] = useState<Department | "new" | null>(null);
  const del = useDelete(api.departments.remove, list.reload);

  const columns: Column<Department>[] = [
    { key: "name", header: "Name", sortKey: "name", primary: true, render: (d) => <span className="font-medium">{d.name}</span> },
    { key: "code", header: "Code", sortKey: "code", render: (d) => <span className="font-mono text-xs">{d.code}</span> },
    { key: "desc", header: "Description", render: (d) => d.description || "—", hideOnMobile: true },
    { key: "count", header: "Employees", render: (d) => d.employeeCount ?? 0 },
    { key: "actions", header: <span className="sr-only">Actions</span>, className: "text-right", render: (d) => <RowActions label={d.name} onEdit={() => setEditing(d)} onDelete={() => del.setTarget(d)} /> },
  ];

  return (
    <Card>
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border p-4">
        <Field label="Search departments" hideLabel className="w-full sm:w-72">
          <Input type="search" placeholder="Search departments" value={list.filters.search} onChange={(e) => list.setFilter("search", e.target.value)} />
        </Field>
        <Button onClick={() => setEditing("new")} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
          Add department
        </Button>
      </div>
      <Table
        caption="Departments"
        columns={columns}
        rows={list.rows}
        rowKey={(d) => d.id}
        loading={list.loading}
        error={list.error}
        onRetry={list.reload}
        sort={list.sort}
        onSortChange={list.setSort}
        empty={<EmptyState title="No departments yet" action={<Button onClick={() => setEditing("new")}>Add department</Button>} />}
      />
      <Pagination meta={list.meta} onPage={list.setPage} />
      {editing && <DepartmentModal department={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} onSaved={() => (setEditing(null), list.reload())} />}
      <ConfirmDialog
        open={!!del.target}
        title="Delete department?"
        message={`Delete ${del.target?.name}? Departments with employees cannot be deleted.`}
        confirmLabel="Delete"
        pending={del.pending}
        onConfirm={del.confirm}
        onClose={() => del.setTarget(null)}
      />
    </Card>
  );
}

function DepartmentModal({ department, onClose, onSaved }: { department?: Department; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ name: department?.name ?? "", code: department?.code ?? "", description: department?.description ?? "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const submit = async () => {
    const e: Record<string, string> = {};
    if (f.name.trim().length < 2) e.name = "Name must be at least 2 characters";
    if (!/^[A-Za-z0-9_-]{1,20}$/.test(f.code.trim())) e.code = "Use up to 20 letters, digits, _ or -";
    setErrors(e);
    if (Object.keys(e).length) return;
    setPending(true);
    try {
      const body = { name: f.name.trim(), code: f.code.trim(), description: f.description.trim() };
      await (department ? api.departments.update(department.id, body) : api.departments.create(body));
      toast.success(department ? "Department updated" : "Department created");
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
      title={department ? "Edit department" : "Add department"}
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
        <Field label="Code" hint="Short unique code, e.g. ENG" error={errors.code} required>
          <Input value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} />
        </Field>
        <Field label="Description" error={errors.description}>
          <Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        </Field>
      </div>
    </Modal>
  );
}

function DesignationsTab() {
  const list = useList(api.designations.list, { filters: { search: "", departmentId: "" }, sortBy: "name", sortOrder: "asc" });
  const departments = useAsync(() => api.departments.list({ pageSize: 100, sortBy: "name", sortOrder: "asc" }), []);
  const [editing, setEditing] = useState<Designation | "new" | null>(null);
  const del = useDelete(api.designations.remove, list.reload);
  const depOptions = (departments.data?.data ?? []).map((d) => ({ value: d.id, label: d.name }));

  const columns: Column<Designation>[] = [
    { key: "name", header: "Title", sortKey: "name", primary: true, render: (d) => <span className="font-medium">{d.name}</span> },
    { key: "code", header: "Code", sortKey: "code", render: (d) => <span className="font-mono text-xs">{d.code}</span> },
    { key: "dept", header: "Department", render: (d) => d.departmentId?.name ?? "Any" },
    { key: "actions", header: <span className="sr-only">Actions</span>, className: "text-right", render: (d) => <RowActions label={d.name} onEdit={() => setEditing(d)} onDelete={() => del.setTarget(d)} /> },
  ];

  return (
    <Card>
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border p-4">
        <div className="flex w-full flex-wrap gap-3 sm:w-auto">
          <Field label="Search designations" hideLabel className="w-full sm:w-64">
            <Input type="search" placeholder="Search designations" value={list.filters.search} onChange={(e) => list.setFilter("search", e.target.value)} />
          </Field>
          <Field label="Department" hideLabel className="w-full sm:w-52">
            <Select value={list.filters.departmentId} onChange={(e) => list.setFilter("departmentId", e.target.value)} placeholder="All departments" options={depOptions} />
          </Field>
        </div>
        <Button onClick={() => setEditing("new")} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
          Add designation
        </Button>
      </div>
      <Table
        caption="Designations"
        columns={columns}
        rows={list.rows}
        rowKey={(d) => d.id}
        loading={list.loading}
        error={list.error}
        onRetry={list.reload}
        sort={list.sort}
        onSortChange={list.setSort}
        empty={<EmptyState title="No designations yet" action={<Button onClick={() => setEditing("new")}>Add designation</Button>} />}
      />
      <Pagination meta={list.meta} onPage={list.setPage} />
      {editing && (
        <DesignationModal designation={editing === "new" ? undefined : editing} departments={depOptions} onClose={() => setEditing(null)} onSaved={() => (setEditing(null), list.reload())} />
      )}
      <ConfirmDialog
        open={!!del.target}
        title="Delete designation?"
        message={`Delete ${del.target?.name}? Designations assigned to employees cannot be deleted.`}
        confirmLabel="Delete"
        pending={del.pending}
        onConfirm={del.confirm}
        onClose={() => del.setTarget(null)}
      />
    </Card>
  );
}

function DesignationModal({
  designation,
  departments,
  onClose,
  onSaved,
}: {
  designation?: Designation;
  departments: { value: string; label: string }[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [f, setF] = useState({ name: designation?.name ?? "", code: designation?.code ?? "", departmentId: designation?.departmentId?.id ?? "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const submit = async () => {
    const e: Record<string, string> = {};
    if (f.name.trim().length < 2) e.name = "Title must be at least 2 characters";
    if (!/^[A-Za-z0-9_-]{1,20}$/.test(f.code.trim())) e.code = "Use up to 20 letters, digits, _ or -";
    setErrors(e);
    if (Object.keys(e).length) return;
    setPending(true);
    try {
      const body = { name: f.name.trim(), code: f.code.trim(), departmentId: f.departmentId || null };
      await (designation ? api.designations.update(designation.id, body) : api.designations.create(body));
      toast.success(designation ? "Designation updated" : "Designation created");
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
      title={designation ? "Edit designation" : "Add designation"}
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
        <Field label="Title" error={errors.name} required>
          <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label="Code" error={errors.code} required>
          <Input value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} />
        </Field>
        <Field label="Department" error={errors.departmentId}>
          <Select value={f.departmentId} onChange={(e) => setF({ ...f, departmentId: e.target.value })} placeholder="Any department" options={departments} />
        </Field>
      </div>
    </Modal>
  );
}
