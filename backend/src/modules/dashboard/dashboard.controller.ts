import type { Ctx } from "../../utils/route";
import * as service from "./dashboard.service";

type None = Ctx<object, object, object>;

export const stats = async ({ user }: None) => ({ data: await service.companyStats(user) });
export const me = async ({ user }: None) => ({ data: await service.myStats(user) });
export const platform = async () => ({ data: await service.platformStats() });
