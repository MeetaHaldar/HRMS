import type { z } from "zod";
import type { Ctx } from "../../utils/route";
import type { idParams } from "../../utils/validators";
import type * as s from "./companies.schema";
import * as service from "./companies.service";

type Id = z.output<typeof idParams>;

export const list = async ({ query }: Ctx<object, z.output<typeof s.listCompaniesQuery>, object>) => service.list(query);
export const create = async ({ user, body }: Ctx<z.output<typeof s.createCompanyBody>, object, object>) => ({
  data: await service.create(user, body),
});
export const get = async ({ params }: Ctx<object, object, Id>) => ({ data: await service.get(params.id) });
export const update = async ({ user, params, body }: Ctx<z.output<typeof s.updateCompanyBody>, object, Id>) => ({
  data: await service.update(user, params.id, body),
});
export const deactivate = async ({ user, params }: Ctx<object, object, Id>) => ({ data: await service.deactivate(user, params.id) });
export const getMine = async ({ companyId }: Ctx<object, object, object>) => ({ data: await service.get(companyId) });
export const updateMine = async ({ user, companyId, body }: Ctx<z.output<typeof s.updateMyCompanyBody>, object, object>) => ({
  data: await service.update(user, companyId, body),
});
