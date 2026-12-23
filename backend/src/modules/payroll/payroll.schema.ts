import { z } from "zod";
import { monthString } from "../../utils/dates";
import { listQuery } from "../../utils/pagination";
import { objectId } from "../../utils/validators";

export const generateBody = z.strictObject({
  month: monthString,
  employeeIds: z.array(objectId).max(1000).optional(),
  regenerate: z.boolean().default(false),
});

export const markPaidBody = z.strictObject({ month: monthString, employeeIds: z.array(objectId).max(1000).optional() });

export const listPayslipsQuery = listQuery(["year", "netPay", "createdAt"], {
  month: monthString.optional(),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  employeeId: objectId.optional(),
  status: z.enum(["GENERATED", "PAID"]).optional(),
});

export const summaryQuery = z.strictObject({ year: z.coerce.number().int().min(2000).max(2100) });
