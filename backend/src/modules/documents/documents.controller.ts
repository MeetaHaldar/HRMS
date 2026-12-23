import type { z } from "zod";
import type { Ctx } from "../../utils/route";
import type { idParams } from "../../utils/validators";
import type * as s from "./documents.schema";
import * as service from "./documents.service";

type Id = z.output<typeof idParams>;
type Item = Ctx<z.output<typeof s.trashItemBody>, object, object>;

export const listFolders = async ({ user, query }: Ctx<object, z.output<typeof s.listFoldersQuery>, object>) => service.listFolders(user, query);
export const createFolder = async ({ user, body }: Ctx<z.output<typeof s.createFolderBody>, object, object>) => ({ data: await service.createFolder(user, body) });
export const updateFolder = async ({ user, params, body }: Ctx<z.output<typeof s.updateFolderBody>, object, Id>) => ({
  data: await service.updateFolder(user, params.id, body),
});

export const listFiles = async ({ user, query }: Ctx<object, z.output<typeof s.listFilesQuery>, object>) => service.listFiles(user, query);
export const createFile = async ({ user, body }: Ctx<z.output<typeof s.createFileBody>, object, object>) => ({ data: await service.createFile(user, body) });
export const getFile = async ({ user, params }: Ctx<object, object, Id>) => ({ data: await service.getFile(user, params.id) });
export const updateFile = async ({ user, params, body }: Ctx<z.output<typeof s.updateFileBody>, object, Id>) => ({
  data: await service.updateFile(user, params.id, body),
});

export const listTrash = async ({ user }: Ctx<object, object, object>) => ({ data: await service.listTrash(user) });
export const trash = async ({ user, body }: Item) => ({ data: await service.trash(user, body.type, body.id) });
export const restore = async ({ user, body }: Item) => ({ data: await service.restore(user, body.type, body.id) });
export const purge = async ({ user, body }: Item) => ({ data: await service.purge(user, body.type, body.id) });
