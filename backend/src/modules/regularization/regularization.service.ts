import { Types } from "mongoose";
import type { z } from "zod";
import type { AuthUser } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { dayString, monthRange } from "../../utils/dates";
import { listRequests } from "../../utils/requestList";
import { cancelOwn, decide } from "../../utils/workflow";
import * as attendance from "../attendance/attendance.service";
import { Attendance } from "../attendance/attendance.model";
import { employeeScope, requireEmployee } from "../employees/employee.access";
import { getSettings } from "../settings/settings.service";
import { RegularizationRequest } from "./regularization.model";
import type * as s from "./regularization.schema";

const POPULATE = [
  { path: "employeeId", select: "code firstName lastName email photoUrl managerId" },
  { path: "decidedBy", select: "name email" },
];

async function monthUsage(companyId: string, employeeId: string, year: number, month: number) {
  const { start, end } = monthRange(year, month);
  const rows = await RegularizationRequest.find({ companyId, employeeId, date: { $gte: start, $lt: end }, status: { $in: ["PENDING", "APPROVED"] } });
  return { rows, approved: rows.filter((r) => r.status === "APPROVED").length, pending: rows.filter((r) => r.status === "PENDING").length };
}

/** Past working days in the month that were late or absent and are not yet requested. */
export async function eligible(user: AuthUser, q: z.output<typeof s.monthQuery>) {
  const employeeId = q.employeeId ?? requireEmployee(user);
  const cal = await attendance.monthly(user, { month: q.month, employeeId });
  const usage = await monthUsage(user.companyId as string, employeeId, q.month.year, q.month.month);
  const requested = new Set(usage.rows.map((r) => dayString(r.date)));
  return cal.days
    .filter((d) => (d.status === "LATE" || d.status === "ABSENT") && !d.regularized && !requested.has(d.date))
    .map((d) => ({ date: d.date, status: d.status, checkIn: d.checkIn }));
}

export async function summary(user: AuthUser, q: z.output<typeof s.monthQuery>) {
  const employeeId = q.employeeId ?? requireEmployee(user);
  await employeeScope(user, employeeId);
  const companyId = user.companyId as string;
  const [settings, usage] = await Promise.all([getSettings(companyId), monthUsage(companyId, employeeId, q.month.year, q.month.month)]);
  const allowed = settings.regularization?.allowedPerMonth ?? 0;
  return { allowed, approved: usage.approved, pending: usage.pending, remaining: Math.max(0, allowed - usage.approved - usage.pending) };
}

export async function apply(user: AuthUser, body: z.output<typeof s.applyBody>) {
  const companyId = user.companyId as string;
  const employeeId = requireEmployee(user);
  const month = { year: body.date.getUTCFullYear(), month: body.date.getUTCMonth() + 1 };
  const days = await eligible(user, { month });
  if (!days.some((d) => d.date === dayString(body.date))) {
    throw AppError.badRequest("This date cannot be regularized (not a past late or absent working day, or already requested)");
  }
  const { allowed, remaining } = await summary(user, { month });
  if (remaining <= 0) throw AppError.badRequest(`Regularization limit reached (${allowed} per month)`);
  const req = await RegularizationRequest.create({ ...body, companyId, employeeId, createdBy: user.id });
  return req.populate(POPULATE);
}

export function list(user: AuthUser, q: z.output<typeof s.listQuerySchema>) {
  const extra: Record<string, unknown> = {};
  if (q.month) {
    const { start, end } = monthRange(q.month.year, q.month.month);
    extra.date = { $gte: start, $lt: end };
  }
  return listRequests(RegularizationRequest, user, q, extra, POPULATE);
}

export async function approve(user: AuthUser, id: string, note?: string) {
  const req = await decide(RegularizationRequest, user, id, "APPROVED", note);
  // Mark the day as present. Late check-ins keep their timestamps.
  await Attendance.updateOne(
    { companyId: req.companyId, employeeId: req.employeeId, date: req.date },
    {
      $set: { status: "PRESENT", regularized: true, updatedBy: new Types.ObjectId(user.id) },
      $setOnInsert: { checkIn: null, checkOut: null, workMinutes: 0, createdBy: new Types.ObjectId(user.id) },
    },
    { upsert: true },
  );
  return req.populate(POPULATE);
}

export const reject = async (user: AuthUser, id: string, note?: string) =>
  (await decide(RegularizationRequest, user, id, "REJECTED", note)).populate(POPULATE);
export const cancel = async (user: AuthUser, id: string) => (await cancelOwn(RegularizationRequest, user, id)).populate(POPULATE);
