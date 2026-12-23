import { model } from "mongoose";
import { baseSchema, ObjectId } from "../../utils/schema";

const folderSchema = baseSchema({
  name: { type: String, required: true, trim: true },
  description: { type: String, default: "" },
  // ORG folders are visible to every employee; EMPLOYEE folders to HR and the owner.
  scope: { type: String, enum: ["ORG", "EMPLOYEE"], required: true },
  employeeId: { type: ObjectId, ref: "Employee", default: null },
  deletedAt: { type: Date, default: null },
});
folderSchema.index({ companyId: 1, scope: 1, deletedAt: 1 });
folderSchema.index({ companyId: 1, employeeId: 1 });
export const DocumentFolder = model("DocumentFolder", folderSchema);

const fileSchema = baseSchema({
  folderId: { type: ObjectId, ref: "DocumentFolder", required: true },
  employeeId: { type: ObjectId, ref: "Employee", default: null },
  name: { type: String, required: true, trim: true },
  // Storage is external (e.g. object storage); the API stores metadata and the URL.
  url: { type: String, required: true },
  mimeType: { type: String, default: null },
  sizeBytes: { type: Number, default: null, min: 0 },
  deletedAt: { type: Date, default: null },
});
fileSchema.index({ companyId: 1, folderId: 1, deletedAt: 1 });
fileSchema.index({ companyId: 1, employeeId: 1, deletedAt: 1 });
export const DocumentFile = model("DocumentFile", fileSchema);
