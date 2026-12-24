import { useState } from "react";
import { ExternalLink, FilePlus, Folder as FolderIcon, FolderPlus, RotateCcw, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  SkeletonBlock,
  Table,
  TabPanel,
  Tabs,
  Textarea,
  cn,
  useToast,
  type Column,
} from "../design-system";
import { api, type DocFile, type Folder } from "../lib/api";
import { useAuth } from "../lib/auth";
import { formatDate, fullName } from "../lib/format";
import { errorMessage, fieldErrors, useAsync } from "../lib/hooks";

export default function Documents() {
  const { user } = useAuth();
  const isHr = user?.role === "HR";
  const [tab, setTab] = useState("library");
  return (
    <>
      <PageHeader title="Documents" description="Company policies and employee documents. Files are stored by link." />
      {isHr && (
        <Tabs
          label="Document views"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "library", label: "Library" },
            { id: "trash", label: "Trash" },
          ]}
        />
      )}
      <TabPanel label={tab === "trash" ? "Trash" : "Library"}>{tab === "trash" && isHr ? <TrashView /> : <Library isHr={isHr} />}</TabPanel>
    </>
  );
}

function Library({ isHr }: { isHr: boolean }) {
  const { user } = useAuth();
  const toast = useToast();
  const [scope, setScope] = useState<"" | "ORG" | "EMPLOYEE">("");
  const folders = useAsync(() => api.documents.folders({ pageSize: 100, sortBy: "name", sortOrder: "asc", scope: scope || undefined }), [scope]);
  const [selected, setSelected] = useState<Folder | null>(null);
  const files = useAsync(() => (selected ? api.documents.files({ folderId: selected.id, pageSize: 100, sortBy: "name", sortOrder: "asc" }) : Promise.resolve(null)), [selected?.id]);
  const [newFolder, setNewFolder] = useState(false);
  const [newFile, setNewFile] = useState(false);
  const [trashing, setTrashing] = useState<{ type: "folder" | "file"; id: string; name: string } | null>(null);
  const [pending, setPending] = useState(false);

  const canAddFile = selected && (isHr || (selected.scope === "EMPLOYEE" && selected.employeeId?.id === user?.employeeId));

  const moveToTrash = async () => {
    if (!trashing) return;
    setPending(true);
    try {
      await api.documents.moveToTrash(trashing.type, trashing.id);
      toast.success(`${trashing.name} moved to trash`);
      if (trashing.type === "folder") {
        setSelected(null);
        folders.reload();
      } else files.reload();
      setTrashing(null);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setPending(false);
    }
  };

  const fileColumns: Column<DocFile>[] = [
    { key: "name", header: "Name", primary: true, render: (f) => <span className="font-medium">{f.name}</span> },
    { key: "type", header: "Type", render: (f) => f.mimeType ?? "—", hideOnMobile: true },
    { key: "added", header: "Added", render: (f) => formatDate(f.createdAt) },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "text-right",
      render: (f) => (
        <div className="flex items-center justify-end gap-2">
          <a href={f.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 rounded text-sm font-medium text-primary hover:underline focus-ring">
            Open <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only">{f.name} (opens in a new tab)</span>
          </a>
          {isHr && (
            <Button variant="ghost" size="icon" className="h-8 w-8 text-danger" onClick={() => setTrashing({ type: "file", id: f.id, name: f.name })} aria-label={`Move ${f.name} to trash`}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
      <Card aria-labelledby="folders">
        <CardHeader
          id="folders"
          title="Folders"
          actions={
            isHr && (
              <Button size="sm" onClick={() => setNewFolder(true)} icon={<FolderPlus className="h-4 w-4" aria-hidden="true" />}>
                New
              </Button>
            )
          }
        />
        <div className="border-b border-border p-3">
          <Field label="Folder type" hideLabel>
            <Select value={scope} onChange={(e) => setScope(e.target.value as "" | "ORG" | "EMPLOYEE")} placeholder="All folders" options={[{ value: "ORG", label: "Organisation" }, { value: "EMPLOYEE", label: "Employee" }]} />
          </Field>
        </div>
        <CardBody className="p-2 sm:p-2">
          {folders.error ? (
            <ErrorState error={folders.error} onRetry={folders.reload} />
          ) : !folders.data ? (
            <SkeletonBlock />
          ) : folders.data.data.length === 0 ? (
            <EmptyState title="No folders" />
          ) : (
            <ul className="space-y-0.5">
              {folders.data.data.map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(f)}
                    aria-current={selected?.id === f.id ? "true" : undefined}
                    className={cn("flex w-full items-center gap-3 rounded px-3 py-2 text-left text-sm focus-ring", selected?.id === f.id ? "bg-primary-soft text-primary" : "text-fg hover:bg-surface-2")}
                  >
                    <FolderIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{f.name}</span>
                      <span className="block truncate text-xs text-fg-muted">{f.scope === "ORG" ? "Organisation" : fullName(f.employeeId)}</span>
                    </span>
                    <span className="text-xs text-fg-muted">{f.fileCount ?? 0}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <Card aria-labelledby="files">
        <CardHeader
          id="files"
          title={selected ? selected.name : "Files"}
          description={selected?.description || (selected ? undefined : "Choose a folder to see its files.")}
          actions={
            selected && (
              <>
                {canAddFile && (
                  <Button size="sm" onClick={() => setNewFile(true)} icon={<FilePlus className="h-4 w-4" aria-hidden="true" />}>
                    Add file
                  </Button>
                )}
                {isHr && (
                  <Button size="sm" variant="secondary" onClick={() => setTrashing({ type: "folder", id: selected.id, name: selected.name })} icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}>
                    Delete folder
                  </Button>
                )}
              </>
            )
          }
        />
        {!selected ? (
          <EmptyState icon={<FolderIcon className="h-6 w-6" />} title="No folder selected" />
        ) : (
          <Table caption={`Files in ${selected.name}`} columns={fileColumns} rows={files.data?.data} rowKey={(f) => f.id} loading={files.loading} error={files.error} onRetry={files.reload} empty={<EmptyState title="This folder is empty" />} />
        )}
      </Card>

      {newFolder && <FolderModal onClose={() => setNewFolder(false)} onSaved={() => (setNewFolder(false), folders.reload())} />}
      {newFile && selected && <FileModal folder={selected} onClose={() => setNewFile(false)} onSaved={() => (setNewFile(false), files.reload(), folders.reload())} />}
      <ConfirmDialog
        open={!!trashing}
        title="Move to trash?"
        message={`${trashing?.name} will be moved to the trash${trashing?.type === "folder" ? " together with its files" : ""}. HR can restore it later.`}
        confirmLabel="Move to trash"
        pending={pending}
        onConfirm={moveToTrash}
        onClose={() => setTrashing(null)}
      />
    </div>
  );
}

function FolderModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ name: "", description: "", scope: "ORG" as "ORG" | "EMPLOYEE", employeeId: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const emps = useAsync(() => api.employees.list({ pageSize: 100, sortBy: "firstName", sortOrder: "asc", status: "ACTIVE" }), []);
  const submit = async () => {
    const e: Record<string, string> = {};
    if (!f.name.trim()) e.name = "Name is required";
    if (f.scope === "EMPLOYEE" && !f.employeeId) e.employeeId = "Choose an employee";
    setErrors(e);
    if (Object.keys(e).length) return;
    setPending(true);
    try {
      await api.documents.createFolder({ name: f.name.trim(), description: f.description.trim(), scope: f.scope, employeeId: f.scope === "EMPLOYEE" ? f.employeeId : undefined });
      toast.success("Folder created");
      onSaved();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setPending(false);
    }
  };
  return (
    <Modal open onClose={onClose} title="New folder" onSubmit={submit} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={pending}>Create</Button></>}>
      <div className="space-y-4">
        <Field label="Name" error={errors.name} required>
          <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label="Description">
          <Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} rows={2} />
        </Field>
        <Field label="Visible to" hint="Employee folders are visible to HR and that employee only.">
          <Select value={f.scope} onChange={(e) => setF({ ...f, scope: e.target.value as "ORG" | "EMPLOYEE" })} options={[{ value: "ORG", label: "Everyone in the company" }, { value: "EMPLOYEE", label: "One employee" }]} />
        </Field>
        {f.scope === "EMPLOYEE" && (
          <Field label="Employee" error={errors.employeeId} required>
            <Select value={f.employeeId} onChange={(e) => setF({ ...f, employeeId: e.target.value })} placeholder="Choose an employee" options={(emps.data?.data ?? []).map((x) => ({ value: x.id, label: `${fullName(x)} (${x.code})` }))} />
          </Field>
        )}
      </div>
    </Modal>
  );
}

function FileModal({ folder, onClose, onSaved }: { folder: Folder; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ name: "", url: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const submit = async () => {
    const e: Record<string, string> = {};
    if (!f.name.trim()) e.name = "Name is required";
    if (!/^https?:\/\/\S+$/i.test(f.url.trim())) e.url = "Enter a link starting with http:// or https://";
    setErrors(e);
    if (Object.keys(e).length) return;
    setPending(true);
    try {
      await api.documents.createFile({ folderId: folder.id, name: f.name.trim(), url: f.url.trim() });
      toast.success("File added");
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
      title={`Add file to ${folder.name}`}
      description="Upload the file to your storage (for example Google Drive or SharePoint) and paste its link."
      onSubmit={submit}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={pending}>Add file</Button></>}
    >
      <div className="space-y-4">
        <Field label="File name" error={errors.name} required>
          <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label="Link" error={errors.url} required>
          <Input type="url" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder="https://" />
        </Field>
      </div>
    </Modal>
  );
}

function TrashView() {
  const toast = useToast();
  const trash = useAsync(() => api.documents.trash(), []);
  const [purging, setPurging] = useState<{ type: "folder" | "file"; id: string; name: string } | null>(null);
  const [pending, setPending] = useState(false);

  const restore = async (type: "folder" | "file", id: string, name: string) => {
    try {
      await api.documents.restore(type, id);
      toast.success(`${name} restored`);
      trash.reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  const purge = async () => {
    if (!purging) return;
    setPending(true);
    try {
      await api.documents.purge(purging.type, purging.id);
      toast.success(`${purging.name} permanently deleted`);
      setPurging(null);
      trash.reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setPending(false);
    }
  };

  if (trash.error) return <ErrorState error={trash.error} onRetry={trash.reload} />;
  if (!trash.data) return <SkeletonBlock />;
  const items = [
    ...trash.data.folders.map((f) => ({ type: "folder" as const, id: f.id, name: f.name, deletedAt: f.deletedAt })),
    ...trash.data.files.map((f) => ({ type: "file" as const, id: f.id, name: f.name, deletedAt: f.deletedAt })),
  ];
  type Item = (typeof items)[number];
  const columns: Column<Item>[] = [
    { key: "name", header: "Name", primary: true, render: (i) => <span className="font-medium">{i.name}</span> },
    { key: "type", header: "Type", render: (i) => (i.type === "folder" ? "Folder" : "File") },
    { key: "deleted", header: "Deleted", render: (i) => formatDate(i.deletedAt) },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "text-right",
      render: (i) => (
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="secondary" onClick={() => restore(i.type, i.id, i.name)} icon={<RotateCcw className="h-4 w-4" aria-hidden="true" />} aria-label={`Restore ${i.name}`}>
            Restore
          </Button>
          <Button size="sm" variant="danger" onClick={() => setPurging(i)} aria-label={`Delete ${i.name} permanently`}>
            Delete
          </Button>
        </div>
      ),
    },
  ];
  return (
    <Card>
      <Table caption="Trash" columns={columns} rows={items} rowKey={(i) => `${i.type}-${i.id}`} empty={<EmptyState icon={<Trash2 className="h-6 w-6" />} title="Trash is empty" />} />
      <ConfirmDialog open={!!purging} title="Delete permanently?" message={`${purging?.name} will be deleted for good. This cannot be undone.`} confirmLabel="Delete permanently" pending={pending} onConfirm={purge} onClose={() => setPurging(null)} />
    </Card>
  );
}
