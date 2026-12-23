import type { z } from "zod";
import type { Ctx } from "../../utils/route";
import type { idParams } from "../../utils/validators";
import type * as s from "./users.schema";
import * as service from "./users.service";

type Id = z.output<typeof idParams>;

export const list = async ({ user, query }: Ctx<object, z.output<typeof s.listUsersQuery>, object>) => service.list(user, query);
export const get = async ({ user, params }: Ctx<object, object, Id>) => ({ data: await service.get(user, params.id) });
export const create = async ({ user, body }: Ctx<z.output<typeof s.createUserBody>, object, object>) => ({
  data: await service.create(user, body),
});
export const update = async ({ user, params, body }: Ctx<z.output<typeof s.updateUserBody>, object, Id>) => ({
  data: await service.update(user, params.id, body),
});
