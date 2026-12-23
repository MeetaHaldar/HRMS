import { z } from "zod";
import { listQuery } from "../../utils/pagination";
import { httpUrl, nonEmpty, objectId, searchString } from "../../utils/validators";

export const createFolderBody = z
  .strictObject({
    name: z.string().trim().min(1).max(100),
    description: z.string().trim().max(500).default(""),
    scope: z.enum(["ORG", "EMPLOYEE"]),
    employeeId: objectId.optional(),
  })
  .refine((v) => (v.scope === "EMPLOYEE") === !!v.employeeId, {
    message: "employeeId is required for EMPLOYEE folders and not allowed for ORG folders",
    path: ["employeeId"],
  });
export const updateFolderBody = nonEmpty(
  z.strictObject({ name: z.string().trim().min(1).max(100).optional(), description: z.string().trim().max(500).optional() }),
);
export const listFoldersQuery = listQuery(["createdAt", "name"], {
  scope: z.enum(["ORG", "EMPLOYEE"]).optional(),
  employeeId: objectId.optional(),
  search: searchString.optional(),
});

export const createFileBody = z.strictObject({
  folderId: objectId,
  name: z.string().trim().min(1).max(200),
  url: httpUrl,
  mimeType: z.string().trim().max(100).regex(/^[\w.+-]+\/[\w.+-]+$/, "Invalid MIME type").optional(),
  sizeBytes: z.number().int().min(0).max(1e10).optional(),
});
export const updateFileBody = nonEmpty(
  z.strictObject({
    name: z.string().trim().min(1).max(200).optional(),
    url: httpUrl.optional(),
    folderId: objectId.optional(),
    mimeType: z.string().trim().max(100).optional(),
    sizeBytes: z.number().int().min(0).max(1e10).optional(),
  }),
);
export const listFilesQuery = listQuery(["createdAt", "name"], {
  folderId: objectId.optional(),
  search: searchString.optional(),
});

export const trashItemBody = z.strictObject({ type: z.enum(["folder", "file"]), id: objectId });
