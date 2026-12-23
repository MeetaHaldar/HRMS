import { z } from "zod";
import { dateOnly, monthString } from "../../utils/dates";
import { listQuery } from "../../utils/pagination";
import { boolString, objectId } from "../../utils/validators";
import { REQUEST_STATUS } from "../leave/leave.model";

export const applyBody = z.strictObject({ date: dateOnly, reason: z.string().trim().min(3).max(500) });

export const listQuerySchema = listQuery(["createdAt", "date"], {
  status: z.enum(REQUEST_STATUS).optional(),
  employeeId: objectId.optional(),
  month: monthString.optional(),
  actionable: boolString.optional(),
});

export const monthQuery = z.strictObject({ month: monthString, employeeId: objectId.optional() });
