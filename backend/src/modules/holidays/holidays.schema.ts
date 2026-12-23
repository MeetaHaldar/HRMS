import { z } from "zod";
import { dateOnly } from "../../utils/dates";
import { listQuery } from "../../utils/pagination";
import { nonEmpty } from "../../utils/validators";

export const createHolidayBody = z.strictObject({
  name: z.string().trim().min(2).max(100),
  date: dateOnly,
  days: z.number().int().min(1).max(31).default(1),
});
export const updateHolidayBody = nonEmpty(
  z.strictObject({
    name: z.string().trim().min(2).max(100).optional(),
    date: dateOnly.optional(),
    days: z.number().int().min(1).max(31).optional(),
  }),
);
export const listHolidaysQuery = listQuery(["date", "name"], {
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  from: dateOnly.optional(),
  to: dateOnly.optional(),
  upcoming: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
});
