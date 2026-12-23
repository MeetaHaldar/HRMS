import type { z } from "zod";
import type { AuthUser } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { paginate, searchRegex } from "../../utils/pagination";
import { Employee } from "../employees/employee.model";
import { DocumentFile, DocumentFolder } from "./document.model";
import type * as s from "./documents.schema";

const isHr = (u: AuthUser) => u.role === "HR";

/** Folders visible to the caller: HR sees all; others see ORG folders and their own folders. */
const folderVisibility = (u: AuthUser) =>
  isHr(u) ? {} : { $or: [{ scope: "ORG" }, { scope: "EMPLOYEE", employeeId: u.employeeId }] };

async function findFolder(user: AuthUser, id: string, { trashed = false } = {}) {
  const f = await DocumentFolder.findOne({ _id: id, companyId: user.companyId, deletedAt: trashed ? { $ne: null } : null, ...folderVisibility(user) });
  if (!f) throw AppError.notFound("Folder");
  return f;
}

// ---- Folders ------------------------------------------------------------------

export async function listFolders(user: AuthUser, q: z.output<typeof s.listFoldersQuery>) {
  const filter: Record<string, unknown> = { companyId: user.companyId, deletedAt: null, ...folderVisibility(user) };
  if (q.scope) filter.scope = q.scope;
  if (q.employeeId) filter.employeeId = q.employeeId;
  if (q.search) filter.name = searchRegex(q.search);
  const page = await paginate(DocumentFolder, filter, { ...q, populate: { path: "employeeId", select: "code firstName lastName" } });
  const counts = await DocumentFile.aggregate<{ _id: unknown; n: number }>([
    { $match: { folderId: { $in: page.data.map((f) => f._id) }, deletedAt: null } },
    { $group: { _id: "$folderId", n: { $sum: 1 } } },
  ]);
  const map = new Map(counts.map((c) => [String(c._id), c.n]));
  return { data: page.data.map((f) => ({ ...f.toJSON(), fileCount: map.get(String(f._id)) ?? 0 })), meta: page.meta };
}

export async function createFolder(user: AuthUser, body: z.output<typeof s.createFolderBody>) {
  if (body.employeeId && !(await Employee.exists({ _id: body.employeeId, companyId: user.companyId, deletedAt: null }))) {
    throw AppError.badRequest("Employee does not exist");
  }
  return DocumentFolder.create({ ...body, companyId: user.companyId, createdBy: user.id });
}

export async function updateFolder(user: AuthUser, id: string, body: z.output<typeof s.updateFolderBody>) {
  const f = await findFolder(user, id);
  Object.assign(f, body, { updatedBy: user.id });
  return f.save();
}

// ---- Files --------------------------------------------------------------------

export async function listFiles(user: AuthUser, q: z.output<typeof s.listFilesQuery>) {
  const filter: Record<string, unknown> = { companyId: user.companyId, deletedAt: null };
  if (q.folderId) {
    await findFolder(user, q.folderId);
    filter.folderId = q.folderId;
  } else if (!isHr(user)) {
    const visible = await DocumentFolder.find({ companyId: user.companyId, deletedAt: null, ...folderVisibility(user) }, { _id: 1 }).lean();
    filter.folderId = { $in: visible.map((f) => f._id) };
  }
  if (q.search) filter.name = searchRegex(q.search);
  return paginate(DocumentFile, filter, q);
}

export async function createFile(user: AuthUser, body: z.output<typeof s.createFileBody>) {
  const folder = await findFolder(user, body.folderId);
  // Employees may add files to their own folder only; ORG folders are HR-managed.
  if (!isHr(user) && folder.scope === "ORG") throw AppError.forbidden("Only HR can add files to organisation folders");
  return DocumentFile.create({ ...body, employeeId: folder.employeeId ?? null, companyId: user.companyId, createdBy: user.id });
}

async function findFile(user: AuthUser, id: string, { trashed = false } = {}) {
  const file = await DocumentFile.findOne({ _id: id, companyId: user.companyId, deletedAt: trashed ? { $ne: null } : null });
  if (!file) throw AppError.notFound("File");
  if (!isHr(user)) {
    const folder = await DocumentFolder.findOne({ _id: file.folderId, companyId: user.companyId, ...folderVisibility(user) });
    if (!folder) throw AppError.notFound("File");
    if (folder.scope === "ORG" && !trashed) return { file, writable: false };
  }
  return { file, writable: true };
}

export async function getFile(user: AuthUser, id: string) {
  return (await findFile(user, id)).file;
}

export async function updateFile(user: AuthUser, id: string, body: z.output<typeof s.updateFileBody>) {
  const { file, writable } = await findFile(user, id);
  if (!writable) throw AppError.forbidden();
  if (body.folderId) {
    const target = await findFolder(user, body.folderId);
    if (!isHr(user) && target.scope === "ORG") throw AppError.forbidden();
    file.employeeId = target.employeeId ?? null;
  }
  Object.assign(file, body, { updatedBy: user.id });
  return file.save();
}

// ---- Trash (HR only) ------------------------------------------------------------

export async function trash(user: AuthUser, type: "folder" | "file", id: string) {
  const now = new Date();
  if (type === "file") {
    const res = await DocumentFile.updateOne({ _id: id, companyId: user.companyId, deletedAt: null }, { deletedAt: now, updatedBy: user.id });
    if (!res.modifiedCount) throw AppError.notFound("File");
  } else {
    const res = await DocumentFolder.updateOne({ _id: id, companyId: user.companyId, deletedAt: null }, { deletedAt: now, updatedBy: user.id });
    if (!res.modifiedCount) throw AppError.notFound("Folder");
    // Files go to the trash with their folder, stamped with the same time so restore brings them back together.
    await DocumentFile.updateMany({ companyId: user.companyId, folderId: id, deletedAt: null }, { deletedAt: now });
  }
  return { type, id, deletedAt: now };
}

export async function listTrash(user: AuthUser) {
  const [folders, files] = await Promise.all([
    DocumentFolder.find({ companyId: user.companyId, deletedAt: { $ne: null } }).sort({ deletedAt: -1 }),
    DocumentFile.find({ companyId: user.companyId, deletedAt: { $ne: null } }).sort({ deletedAt: -1 }),
  ]);
  return { folders, files };
}

export async function restore(user: AuthUser, type: "folder" | "file", id: string) {
  if (type === "file") {
    const file = await DocumentFile.findOne({ _id: id, companyId: user.companyId, deletedAt: { $ne: null } });
    if (!file) throw AppError.notFound("File");
    if (await DocumentFolder.exists({ _id: file.folderId, deletedAt: { $ne: null } })) {
      throw AppError.conflict("Restore the folder first");
    }
    file.deletedAt = null;
    await file.save();
  } else {
    const folder = await DocumentFolder.findOne({ _id: id, companyId: user.companyId, deletedAt: { $ne: null } });
    if (!folder) throw AppError.notFound("Folder");
    await DocumentFile.updateMany({ companyId: user.companyId, folderId: id, deletedAt: folder.deletedAt }, { deletedAt: null });
    folder.deletedAt = null;
    await folder.save();
  }
  return { type, id, restored: true };
}

export async function purge(user: AuthUser, type: "folder" | "file", id: string) {
  if (type === "file") {
    const res = await DocumentFile.deleteOne({ _id: id, companyId: user.companyId, deletedAt: { $ne: null } });
    if (!res.deletedCount) throw AppError.notFound("File in trash");
  } else {
    const res = await DocumentFolder.deleteOne({ _id: id, companyId: user.companyId, deletedAt: { $ne: null } });
    if (!res.deletedCount) throw AppError.notFound("Folder in trash");
    await DocumentFile.deleteMany({ companyId: user.companyId, folderId: id });
  }
  return { type, id, deleted: true };
}
