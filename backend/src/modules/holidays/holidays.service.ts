import type { z } from "zod";
import type { AuthUser } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { addDays, toDay } from "../../utils/dates";
import { paginate } from "../../utils/pagination";
import { Holiday } from "./holiday.model";
import type * as s from "./holidays.schema";

export async function list(companyId: string, q: z.output<typeof s.listHolidaysQuery>) {
  const filter: Record<string, unknown> = { companyId };
  const range: Record<string, Date> = {};
  if (q.year) {
    range.$gte = new Date(Date.UTC(q.year, 0, 1));
    range.$lt = new Date(Date.UTC(q.year + 1, 0, 1));
  }
  if (q.from) range.$gte = q.from;
  if (q.to) range.$lte = q.to;
  if (Object.keys(range).length) filter.date = range;
  if (q.upcoming) filter.endDate = { $gte: toDay(new Date()) };
  return paginate(Holiday, filter, q);
}

export async function create(user: AuthUser, body: z.output<typeof s.createHolidayBody>) {
  return Holiday.create({ ...body, endDate: addDays(body.date, body.days - 1), companyId: user.companyId, createdBy: user.id });
}

export async function update(user: AuthUser, id: string, body: z.output<typeof s.updateHolidayBody>) {
  const h = await Holiday.findOne({ _id: id, companyId: user.companyId });
  if (!h) throw AppError.notFound("Holiday");
  Object.assign(h, body, { updatedBy: user.id });
  h.endDate = addDays(h.date, (h.days ?? 1) - 1);
  return h.save();
}

export async function remove(companyId: string, id: string) {
  const res = await Holiday.deleteOne({ _id: id, companyId });
  if (!res.deletedCount) throw AppError.notFound("Holiday");
  return { id };
}
