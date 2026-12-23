import type { z } from "zod";
import type { Ctx } from "../../utils/route";
import type { idParams } from "../../utils/validators";
import type * as s from "./payroll.schema";
import * as service from "./payroll.service";

export const generate = async ({ user, body }: Ctx<z.output<typeof s.generateBody>, object, object>) => ({ data: await service.generate(user, body) });
export const markPaid = async ({ user, body }: Ctx<z.output<typeof s.markPaidBody>, object, object>) => ({ data: await service.markPaid(user, body) });
export const list = async ({ user, query }: Ctx<object, z.output<typeof s.listPayslipsQuery>, object>) => service.list(user, query);
export const get = async ({ user, params }: Ctx<object, object, z.output<typeof idParams>>) => ({ data: await service.get(user, params.id) });
export const summary = async ({ user, query }: Ctx<object, z.output<typeof s.summaryQuery>, object>) => ({ data: await service.summary(user, query) });
