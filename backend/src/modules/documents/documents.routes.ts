import { defineRoutes } from "../../utils/route";
import { ADMIN, STAFF } from "../../utils/roles";
import { idParams } from "../../utils/validators";
import * as c from "./documents.controller";
import * as s from "./documents.schema";

const r = defineRoutes("/documents", "Documents");
r.get("/folders", { summary: "List visible folders", roles: STAFF, query: s.listFoldersQuery }, c.listFolders);
r.post("/folders", { summary: "Create a folder", roles: ADMIN, body: s.createFolderBody }, c.createFolder);
r.patch("/folders/:id", { summary: "Rename or describe a folder", roles: ADMIN, params: idParams, body: s.updateFolderBody }, c.updateFolder);

r.get("/files", { summary: "List visible files", roles: STAFF, query: s.listFilesQuery }, c.listFiles);
r.post("/files", { summary: "Register a file (metadata + URL)", roles: STAFF, body: s.createFileBody }, c.createFile);
r.get("/files/:id", { summary: "Get a file", roles: STAFF, params: idParams }, c.getFile);
r.patch("/files/:id", { summary: "Update or move a file", roles: STAFF, params: idParams, body: s.updateFileBody }, c.updateFile);

r.get("/trash", { summary: "Trashed folders and files", roles: ADMIN }, c.listTrash);
r.post("/trash", { summary: "Move a folder or file to trash", roles: ADMIN, body: s.trashItemBody, status: 200 }, c.trash);
r.post("/trash/restore", { summary: "Restore from trash", roles: ADMIN, body: s.trashItemBody, status: 200 }, c.restore);
r.post("/trash/purge", { summary: "Permanently delete from trash", roles: ADMIN, body: s.trashItemBody, status: 200 }, c.purge);

export default r;
