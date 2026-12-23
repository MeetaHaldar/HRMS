import type { z } from "zod";
import type { Ctx } from "../../utils/route";
import type { idParams } from "../../utils/validators";
import type * as s from "./subscriptions.schema";
import * as service from "./subscriptions.service";

type Id = z.output<typeof idParams>;

export const listPlans = async ({ user, query }: Ctx<object, z.output<typeof s.listPlansQuery>, object>) => service.listPlans(user, query);
export const createPlan = async ({ user, body }: Ctx<z.output<typeof s.createPlanBody>, object, object>) => ({
  data: await service.createPlan(user, body),
});
export const updatePlan = async ({ user, params, body }: Ctx<z.output<typeof s.updatePlanBody>, object, Id>) => ({
  data: await service.updatePlan(user, params.id, body),
});
export const deletePlan = async ({ params }: Ctx<object, object, Id>) => ({ data: await service.deletePlan(params.id) });
export const assign = async ({ user, body }: Ctx<z.output<typeof s.assignBody>, object, object>) => ({
  data: await service.assign(user, body),
});
export const cancel = async ({ user, params }: Ctx<object, object, Id>) => ({ data: await service.cancel(user, params.id) });
export const list = async ({ query }: Ctx<object, z.output<typeof s.listSubscriptionsQuery>, object>) => service.listSubscriptions(query);
export const mine = async ({ companyId, query }: Ctx<object, z.output<typeof s.historyQuery>, object>) => service.history(companyId, query);
