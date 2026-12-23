import { z } from "zod";
import { dateOnly } from "../../utils/dates";
import { listQuery } from "../../utils/pagination";
import { boolString, nonEmpty, objectId } from "../../utils/validators";
import { REQUEST_STATUS } from "./leave.model";

export const createTypeBody = z.strictObject({
  name: z.string().trim().min(2).max(60),
  isPaid: z.boolean().default(true),
  daysPerYear: z.number().int().min(0).max(366),
  isActive: z.boolean().default(true),
});
export const updateTypeBody = nonEmpty(
  z.strictObject({
    name: z.string().trim().min(2).max(60).optional(),
    isPaid: z.boolean().optional(),
    daysPerYear: z.number().int().min(0).max(366).optional(),
    isActive: z.boolean().optional(),
  }),
);
export const listTypesQuery = listQuery(["name", "createdAt"], { isActive: boolString.optional() });

export const balancesQuery = z.strictObject({
  employeeId: objectId.optional(),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
});
export const adjustBalanceBody = z.strictObject({ allocated: z.number().min(0).max(366) });

export const applyBody = z
  .strictObject({
    leaveTypeId: objectId,
    startDate: dateOnly,
    endDate: dateOnly,
    reason: z.string().trim().min(3).max(500),
  })
  .refine((v) => v.endDate >= v.startDate, { message: "endDate must be on or after startDate", path: ["endDate"] })
  .refine((v) => v.startDate.getUTCFullYear() === v.endDate.getUTCFullYear(), {
    message: "A leave request cannot span two calendar years",
    path: ["endDate"],
  });

export const listRequestsQuery = listQuery(["createdAt", "startDate"], {
  status: z.enum(REQUEST_STATUS).optional(),
  employeeId: objectId.optional(),
  leaveTypeId: objectId.optional(),
  from: dateOnly.optional(),
  to: dateOnly.optional(),
  // Managers and HR: only requests they can decide (excludes their own).
  actionable: boolString.optional(),
});
