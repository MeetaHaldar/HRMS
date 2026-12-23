import { z } from "zod";
import { dateOnly, monthString } from "../../utils/dates";
import { listQuery } from "../../utils/pagination";
import { boolString, objectId } from "../../utils/validators";
import { REQUEST_STATUS } from "../leave/leave.model";

export const applyBody = z
  .strictObject({ startDate: dateOnly, endDate: dateOnly, reason: z.string().trim().min(3).max(500) })
  .refine((v) => v.endDate >= v.startDate, { message: "endDate must be on or after startDate", path: ["endDate"] })
  .refine((v) => v.startDate.getUTCFullYear() === v.endDate.getUTCFullYear() && v.startDate.getUTCMonth() === v.endDate.getUTCMonth(), {
    message: "A WFH request must stay within one month",
    path: ["endDate"],
  });

export const listQuerySchema = listQuery(["createdAt", "startDate"], {
  status: z.enum(REQUEST_STATUS).optional(),
  employeeId: objectId.optional(),
  from: dateOnly.optional(),
  to: dateOnly.optional(),
  actionable: boolString.optional(),
});

export const summaryQuery = z.strictObject({ month: monthString, employeeId: objectId.optional() });
