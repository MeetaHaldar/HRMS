import type { z } from "zod";
import type { Ctx } from "../../utils/route";
import type { idParams } from "../../utils/validators";
import type { decisionBody } from "../../utils/workflow";
import type * as s from "./wfh.schema";
import * as service from "./wfh.service";

type Id = z.output<typeof idParams>;
type Decision = Ctx<z.output<typeof decisionBody>, object, Id>;

export const apply = async ({ user, body }: Ctx<z.output<typeof s.applyBody>, object, object>) => ({ data: await service.apply(user, body) });
export const list = async ({ user, query }: Ctx<object, z.output<typeof s.listQuerySchema>, object>) => service.list(user, query);
export const summary = async ({ user, query }: Ctx<object, z.output<typeof s.summaryQuery>, object>) => ({ data: await service.summary(user, query) });
export const get = async ({ user, params }: Ctx<object, object, Id>) => ({ data: await service.get(user, params.id) });
export const approve = async ({ user, params, body }: Decision) => ({ data: await service.approve(user, params.id, body.note) });
export const reject = async ({ user, params, body }: Decision) => ({ data: await service.reject(user, params.id, body.note) });
export const cancel = async ({ user, params }: Ctx<object, object, Id>) => ({ data: await service.cancel(user, params.id) });
