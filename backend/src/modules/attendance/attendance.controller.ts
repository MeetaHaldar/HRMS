import type { z } from "zod";
import type { Ctx } from "../../utils/route";
import type * as s from "./attendance.schema";
import * as service from "./attendance.service";

type None = Ctx<object, object, object>;
type Q<T extends z.ZodType> = Ctx<object, z.output<T>, object>;

export const checkIn = async ({ user }: None) => ({ data: await service.checkIn(user) });
export const checkOut = async ({ user }: None) => ({ data: await service.checkOut(user) });
export const today = async ({ user }: None) => ({ data: await service.myToday(user) });
export const list = async ({ user, query }: Q<typeof s.listAttendanceQuery>) => service.list(user, query);
export const daily = async ({ user, query }: Q<typeof s.dailyQuery>) => service.daily(user, query);
export const monthly = async ({ user, query }: Q<typeof s.monthlyQuery>) => ({ data: await service.monthly(user, query) });
export const summary = async ({ user, query }: Q<typeof s.summaryQuery>) => ({ data: await service.summary(user, query) });
