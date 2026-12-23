import type { z } from "zod";
import type { Ctx } from "../../utils/route";
import type { idParams } from "../../utils/validators";
import type { decisionBody } from "../../utils/workflow";
import type * as s from "./regularization.schema";
import * as service from "./regularization.service";

type Id = z.output<typeof idParams>;
type Decision = Ctx<z.output<typeof decisionBody>, object, Id>;
type Month = Ctx<object, z.output<typeof s.monthQuery>, object>;

export const apply = async ({ user, body }: Ctx<z.output<typeof s.applyBody>, object, object>) => ({ data: await service.apply(user, body) });
export const list = async ({ user, query }: Ctx<object, z.output<typeof s.listQuerySchema>, object>) => service.list(user, query);
export const eligible = async ({ user, query }: Month) => ({ data: await service.eligible(user, query) });
export const summary = async ({ user, query }: Month) => ({ data: await service.summary(user, query) });
export const approve = async ({ user, params, body }: Decision) => ({ data: await service.approve(user, params.id, body.note) });
export const reject = async ({ user, params, body }: Decision) => ({ data: await service.reject(user, params.id, body.note) });
export const cancel = async ({ user, params }: Ctx<object, object, Id>) => ({ data: await service.cancel(user, params.id) });
