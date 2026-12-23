import { z } from "zod";
import { dateOnly, monthString } from "../../utils/dates";
import { listQuery } from "../../utils/pagination";
import { objectId, searchString } from "../../utils/validators";

export const listAttendanceQuery = listQuery(["date", "checkIn"], {
  employeeId: objectId.optional(),
  from: dateOnly.optional(),
  to: dateOnly.optional(),
  status: z.enum(["PRESENT", "LATE"]).optional(),
});

export const DAILY_CATEGORIES = ["all", "checked_in", "yet_to_check_in", "on_leave", "wfh", "late"] as const;

export const dailyQuery = z.strictObject({
  date: dateOnly.optional(),
  category: z.enum(DAILY_CATEGORIES).default("all"),
  search: searchString.optional(),
  departmentId: objectId.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const monthlyQuery = z.strictObject({ month: monthString, employeeId: objectId.optional() });
export const summaryQuery = z.strictObject({ month: monthString });
