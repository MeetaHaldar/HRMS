import type { z } from "zod";
import type { AuthUser } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { monthRange } from "../../utils/dates";
import { listRequests } from "../../utils/requestList";
import { assertNoOverlap, cancelOwn, decide } from "../../utils/workflow";
import { employeeScope, requireEmployee } from "../employees/employee.access";
import { countWorkingDays } from "../holidays/calendar";
import { getSettings } from "../settings/settings.service";
import { WfhRequest } from "./wfh.model";
import type * as s from "./wfh.schema";

const POPULATE = [
  { path: "employeeId", select: "code firstName lastName email phone photoUrl managerId" },
  { path: "decidedBy", select: "name email" },
];

async function usedInMonth(companyId: string, employeeId: string, year: number, month: number) {
  const { start, end } = monthRange(year, month);
  const rows = await WfhRequest.find({ companyId, employeeId, startDate: { $gte: start, $lt: end }, status: { $in: ["PENDING", "APPROVED"] } });
  return {
    approved: rows.filter((r) => r.status === "APPROVED").reduce((a, r) => a + r.days, 0),
    pending: rows.filter((r) => r.status === "PENDING").reduce((a, r) => a + r.days, 0),
  };
}

export async function summary(user: AuthUser, q: z.output<typeof s.summaryQuery>) {
  const employeeId = q.employeeId ?? requireEmployee(user);
  await employeeScope(user, employeeId);
  const companyId = user.companyId as string;
  const [settings, used] = await Promise.all([getSettings(companyId), usedInMonth(companyId, employeeId, q.month.year, q.month.month)]);
  const allowed = settings.wfh?.allowedDaysPerMonth ?? 0;
  return { allowed, approved: used.approved, pending: used.pending, remaining: Math.max(0, allowed - used.approved - used.pending) };
}

export async function apply(user: AuthUser, body: z.output<typeof s.applyBody>) {
  const companyId = user.companyId as string;
  const employeeId = requireEmployee(user);
  const days = await countWorkingDays(companyId, body.startDate, body.endDate);
  if (days === 0) throw AppError.badRequest("The selected dates contain no working days");
  await assertNoOverlap(WfhRequest, companyId, employeeId, body.startDate, body.endDate);
  const [settings, used] = await Promise.all([
    getSettings(companyId),
    usedInMonth(companyId, employeeId, body.startDate.getUTCFullYear(), body.startDate.getUTCMonth() + 1),
  ]);
  const allowed = settings.wfh?.allowedDaysPerMonth ?? 0;
  if (used.approved + used.pending + days > allowed) {
    throw AppError.badRequest(`WFH limit exceeded: ${allowed} day(s) per month, ${Math.max(0, allowed - used.approved - used.pending)} remaining`);
  }
  const req = await WfhRequest.create({ ...body, days, companyId, employeeId, createdBy: user.id });
  return req.populate(POPULATE);
}

export const list = (user: AuthUser, q: z.output<typeof s.listQuerySchema>) => {
  const extra: Record<string, unknown> = {};
  if (q.from) extra.endDate = { $gte: q.from };
  if (q.to) extra.startDate = { $lte: q.to };
  return listRequests(WfhRequest, user, q, extra, POPULATE);
};

export async function get(user: AuthUser, id: string) {
  const req = await WfhRequest.findOne({ _id: id, companyId: user.companyId }).populate(POPULATE);
  if (!req) throw AppError.notFound("WFH request");
  await employeeScope(user, String((req.employeeId as unknown as { _id: unknown })._id));
  return req;
}

export const approve = async (user: AuthUser, id: string, note?: string) => (await decide(WfhRequest, user, id, "APPROVED", note)).populate(POPULATE);
export const reject = async (user: AuthUser, id: string, note?: string) => (await decide(WfhRequest, user, id, "REJECTED", note)).populate(POPULATE);
export const cancel = async (user: AuthUser, id: string) => (await cancelOwn(WfhRequest, user, id)).populate(POPULATE);
