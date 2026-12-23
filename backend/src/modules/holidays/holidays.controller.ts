import type { z } from "zod";
import type { Ctx } from "../../utils/route";
import type { idParams } from "../../utils/validators";
import type * as s from "./holidays.schema";
import * as service from "./holidays.service";

type Id = z.output<typeof idParams>;

export const list = async ({ companyId, query }: Ctx<object, z.output<typeof s.listHolidaysQuery>, object>) => service.list(companyId, query);
export const create = async ({ user, body }: Ctx<z.output<typeof s.createHolidayBody>, object, object>) => ({ data: await service.create(user, body) });
export const update = async ({ user, params, body }: Ctx<z.output<typeof s.updateHolidayBody>, object, Id>) => ({
  data: await service.update(user, params.id, body),
});
export const remove = async ({ companyId, params }: Ctx<object, object, Id>) => ({ data: await service.remove(companyId, params.id) });
