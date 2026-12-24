import { useState } from "react";
import { CalendarDays, Pencil, Plus, Trash2 } from "lucide-react";
import { Button, Card, ConfirmDialog, EmptyState, Field, Input, Modal, PageHeader, Select, Table, useToast, type Column } from "../design-system";
import { api, type Holiday } from "../lib/api";
import { useAuth } from "../lib/auth";
import { formatDate, toDateInput, WEEKDAYS } from "../lib/format";
import { errorMessage, fieldErrors, useAsync } from "../lib/hooks";

export default function Holidays() {
  const { user } = useAuth();
  const isHr = user?.role === "HR";
  const toast = useToast();
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const list = useAsync(() => api.holidays.list({ year, pageSize: 100, sortBy: "date", sortOrder: "asc" }), [year]);
  const [editing, setEditing] = useState<Holiday | "new" | null>(null);
  const [deleting, setDeleting] = useState<Holiday | null>(null);
  const [pending, setPending] = useState(false);

  const today = new Date().toISOString().slice(0, 10);
  const columns: Column<Holiday>[] = [
    { key: "name", header: "Holiday", primary: true, render: (h) => <span className="font-medium">{h.name}</span> },
    { key: "date", header: "Date", render: (h) => formatDate(h.date, { day: "numeric", month: "long", year: "numeric" }) },
    { key: "day", header: "Day", render: (h) => WEEKDAYS[new Date(h.date).getUTCDay()] },
    { key: "len", header: "Duration", render: (h) => `${h.days} day${h.days === 1 ? "" : "s"}` },
    { key: "when", header: "Status", render: (h) => (h.endDate.slice(0, 10) < today ? <span className="text-fg-muted">Past</span> : <span className="text-success">Upcoming</span>) },
    ...(isHr
      ? [
          {
            key: "actions",
            header: <span className="sr-only">Actions</span>,
            className: "text-right",
            render: (h: Holiday) => (
              <div className="flex justify-end gap-1">
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditing(h)} aria-label={`Edit ${h.name}`}>
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </Button>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-danger" onClick={() => setDeleting(h)} aria-label={`Delete ${h.name}`}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ];

  const remove = async () => {
    if (!deleting) return;
    setPending(true);
    try {
      await api.holidays.remove(deleting.id);
      toast.success(`${deleting.name} deleted`);
      setDeleting(null);
      list.reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Holidays"
        description="Company holiday calendar."
        actions={
          <>
            <Field label="Year" hideLabel>
              <Select
                value={String(year)}
                onChange={(e) => setYear(Number(e.target.value))}
                options={[thisYear - 1, thisYear, thisYear + 1].map((y) => ({ value: String(y), label: String(y) }))}
              />
            </Field>
            {isHr && (
              <Button onClick={() => setEditing("new")} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
                Add holiday
              </Button>
            )}
          </>
        }
      />
      <Card>
        <Table
          caption={`Holidays in ${year}`}
          columns={columns}
          rows={list.data?.data}
          rowKey={(h) => h.id}
          loading={list.loading}
          error={list.error}
          onRetry={list.reload}
          empty={<EmptyState icon={<CalendarDays className="h-6 w-6" />} title={`No holidays in ${year}`} action={isHr && <Button onClick={() => setEditing("new")}>Add holiday</Button>} />}
        />
      </Card>
      {editing && <HolidayModal holiday={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} onSaved={() => (setEditing(null), list.reload())} />}
      <ConfirmDialog open={!!deleting} title="Delete holiday?" message={`Delete ${deleting?.name}?`} confirmLabel="Delete" pending={pending} onConfirm={remove} onClose={() => setDeleting(null)} />
    </>
  );
}

function HolidayModal({ holiday, onClose, onSaved }: { holiday?: Holiday; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ name: holiday?.name ?? "", date: toDateInput(holiday?.date), days: String(holiday?.days ?? 1) });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const submit = async () => {
    const e: Record<string, string> = {};
    if (f.name.trim().length < 2) e.name = "Name must be at least 2 characters";
    if (!f.date) e.date = "Pick a date";
    const days = Number(f.days);
    if (!Number.isInteger(days) || days < 1 || days > 31) e.days = "Enter 1 to 31 days";
    setErrors(e);
    if (Object.keys(e).length) return;
    setPending(true);
    try {
      const body = { name: f.name.trim(), date: f.date, days };
      await (holiday ? api.holidays.update(holiday.id, body) : api.holidays.create(body));
      toast.success(holiday ? "Holiday updated" : "Holiday added");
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
      title={holiday ? "Edit holiday" : "Add holiday"}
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
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Start date" error={errors.date} required>
            <Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
          </Field>
          <Field label="Number of days" error={errors.days} required>
            <Input type="number" min={1} max={31} inputMode="numeric" value={f.days} onChange={(e) => setF({ ...f, days: e.target.value })} />
          </Field>
        </div>
      </div>
    </Modal>
  );
}
