import type { z } from "zod";
import type { Ctx } from "../../utils/route";
import type { idParams } from "../../utils/validators";
import { requireEmployee } from "./employee.access";
import type * as s from "./employees.schema";
import * as service from "./employees.service";

type Id = z.output<typeof idParams>;

export const list = async ({ user, query }: Ctx<object, z.output<typeof s.listEmployeesQuery>, object>) => service.list(user, query);
export const get = async ({ user, params }: Ctx<object, object, Id>) => ({ data: await service.get(user, params.id) });
export const me = async ({ user }: Ctx<object, object, object>) => ({ data: await service.get(user, requireEmployee(user)) });
export const create = async ({ user, body }: Ctx<z.output<typeof s.createEmployeeBody>, object, object>) => ({
  data: await service.create(user, body),
});
export const update = async ({ user, params, body }: Ctx<z.output<typeof s.updateEmployeeBody>, object, Id>) => ({
  data: await service.update(user, params.id, body),
});
export const updateMe = async ({ user, body }: Ctx<z.output<typeof s.updateSelfBody>, object, object>) => ({
  data: await service.updateSelf(user, body),
});
export const remove = async ({ user, params }: Ctx<object, object, Id>) => ({ data: await service.remove(user, params.id) });
export const reports = async ({ user, params, query }: Ctx<object, z.output<typeof s.reportsQuery>, Id>) => ({
  data: await service.reports(user, params.id, query.all),
});
export const documents = async ({ user, params }: Ctx<object, object, Id>) => ({ data: await service.documents(user, params.id) });
