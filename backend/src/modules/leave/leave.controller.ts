import type { z } from "zod";
import type { Ctx } from "../../utils/route";
import type { idParams } from "../../utils/validators";
import type { decisionBody } from "../../utils/workflow";
import type * as s from "./leave.schema";
import * as service from "./leave.service";

type Id = z.output<typeof idParams>;
type Decision = Ctx<z.output<typeof decisionBody>, object, Id>;

export const listTypes = async ({ companyId, query }: Ctx<object, z.output<typeof s.listTypesQuery>, object>) => service.listTypes(companyId, query);
export const createType = async ({ user, body }: Ctx<z.output<typeof s.createTypeBody>, object, object>) => ({ data: await service.createType(user, body) });
export const updateType = async ({ user, params, body }: Ctx<z.output<typeof s.updateTypeBody>, object, Id>) => ({
  data: await service.updateType(user, params.id, body),
});
export const deleteType = async ({ user, params }: Ctx<object, object, Id>) => ({ data: await service.deleteType(user, params.id) });

export const balances = async ({ user, query }: Ctx<object, z.output<typeof s.balancesQuery>, object>) => ({ data: await service.balances(user, query) });
export const adjustBalance = async ({ user, params, body }: Ctx<z.output<typeof s.adjustBalanceBody>, object, Id>) => ({
  data: await service.adjustBalance(user, params.id, body.allocated),
});

export const apply = async ({ user, body }: Ctx<z.output<typeof s.applyBody>, object, object>) => ({ data: await service.apply(user, body) });
export const list = async ({ user, query }: Ctx<object, z.output<typeof s.listRequestsQuery>, object>) => service.list(user, query);
export const get = async ({ user, params }: Ctx<object, object, Id>) => ({ data: await service.get(user, params.id) });
export const approve = async ({ user, params, body }: Decision) => ({ data: await service.approve(user, params.id, body.note) });
export const reject = async ({ user, params, body }: Decision) => ({ data: await service.reject(user, params.id, body.note) });
export const cancel = async ({ user, params }: Ctx<object, object, Id>) => ({ data: await service.cancel(user, params.id) });
