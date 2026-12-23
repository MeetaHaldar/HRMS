import { Types } from "mongoose";
import type { z } from "zod";
import type { AuthUser } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { paginate } from "../../utils/pagination";
import { listRequests } from "../../utils/requestList";
import { assertNoOverlap, cancelOwn, decide } from "../../utils/workflow";
import { employeeScope, requireEmployee } from "../employees/employee.access";
import { Employee } from "../employees/employee.model";
import { countWorkingDays } from "../holidays/calendar";
import { LeaveBalance, LeaveRequest, LeaveType } from "./leave.model";
import type * as s from "./leave.schema";

const REQUEST_POPULATE = [
  { path: "employeeId", select: "code firstName lastName email photoUrl managerId" },
  { path: "leaveTypeId", select: "name isPaid" },
  { path: "decidedBy", select: "name email" },
];

// ---- Leave types --------------------------------------------------------------

export const listTypes = (companyId: string, q: z.output<typeof s.listTypesQuery>) =>
  paginate(LeaveType, { companyId, ...(q.isActive !== undefined ? { isActive: q.isActive } : {}) }, q);

export const createType = (user: AuthUser, body: z.output<typeof s.createTypeBody>) =>
  LeaveType.create({ ...body, companyId: user.companyId, createdBy: user.id });

export async function updateType(user: AuthUser, id: string, body: z.output<typeof s.updateTypeBody>) {
  const t = await LeaveType.findOneAndUpdate({ _id: id, companyId: user.companyId }, { $set: { ...body, updatedBy: user.id } }, { new: true, runValidators: true });
  if (!t) throw AppError.notFound("Leave type");
  return t;
}

export async function deleteType(user: AuthUser, id: string) {
  if (await LeaveRequest.exists({ companyId: user.companyId, leaveTypeId: id })) {
    // Keep history: used types are deactivated instead of deleted.
    return { ...(await updateType(user, id, { isActive: false })).toJSON(), deactivated: true };
  }
  const res = await LeaveType.deleteOne({ _id: id, companyId: user.companyId });
  if (!res.deletedCount) throw AppError.notFound("Leave type");
  await LeaveBalance.deleteMany({ companyId: user.companyId, leaveTypeId: id });
  return { id, deleted: true };
}

// ---- Balances -----------------------------------------------------------------

/** Lazily creates this year's balance rows for every active, limited leave type. */
async function ensureBalances(companyId: string, employeeId: string, year: number) {
  const types = await LeaveType.find({ companyId, isActive: true, daysPerYear: { $gt: 0 } });
  await Promise.all(
    types.map((t) =>
      LeaveBalance.updateOne(
        { companyId, employeeId, leaveTypeId: t._id, year },
        { $setOnInsert: { allocated: t.daysPerYear, used: 0, pending: 0 } },
        { upsert: true },
      ),
    ),
  );
}

export async function balances(user: AuthUser, q: z.output<typeof s.balancesQuery>) {
  const employeeId = q.employeeId ?? requireEmployee(user);
  await employeeScope(user, employeeId);
  if (!(await Employee.exists({ _id: employeeId, companyId: user.companyId, deletedAt: null }))) throw AppError.notFound("Employee");
  const year = q.year ?? new Date().getUTCFullYear();
  await ensureBalances(user.companyId as string, employeeId, year);
  const rows = await LeaveBalance.find({ companyId: user.companyId, employeeId, year }).populate({ path: "leaveTypeId", select: "name isPaid isActive" });
  return rows.map((b) => ({ ...b.toJSON(), available: b.allocated - b.used - b.pending }));
}

export async function adjustBalance(user: AuthUser, id: string, allocated: number) {
  const b = await LeaveBalance.findOne({ _id: id, companyId: user.companyId });
  if (!b) throw AppError.notFound("Leave balance");
  if (allocated < b.used + b.pending) throw AppError.badRequest("Allocation cannot be lower than used + pending days");
  b.allocated = allocated;
  b.updatedBy = new Types.ObjectId(user.id);
  return b.save();
}

// ---- Requests -----------------------------------------------------------------

export async function apply(user: AuthUser, body: z.output<typeof s.applyBody>) {
  const companyId = user.companyId as string;
  const employeeId = requireEmployee(user);
  const type = await LeaveType.findOne({ _id: body.leaveTypeId, companyId, isActive: true });
  if (!type) throw AppError.badRequest("Leave type does not exist or is inactive");

  const days = await countWorkingDays(companyId, body.startDate, body.endDate);
  if (days === 0) throw AppError.badRequest("The selected dates contain no working days");
  await assertNoOverlap(LeaveRequest, companyId, employeeId, body.startDate, body.endDate);

  let balanceId: unknown = null;
  if (type.daysPerYear > 0) {
    const year = body.startDate.getUTCFullYear();
    await ensureBalances(companyId, employeeId, year);
    // Reserve the days atomically so concurrent requests cannot overdraw the balance.
    const reserved = await LeaveBalance.findOneAndUpdate(
      {
        companyId,
        employeeId,
        leaveTypeId: type._id,
        year,
        $expr: { $gte: [{ $subtract: [{ $subtract: ["$allocated", "$used"] }, "$pending"] }, days] },
      },
      { $inc: { pending: days } },
      { new: true },
    );
    if (!reserved) throw AppError.badRequest(`Insufficient ${type.name} balance for ${days} day(s)`);
    balanceId = reserved._id;
  }
  try {
    const req = await LeaveRequest.create({ ...body, companyId, employeeId, days, createdBy: user.id });
    return req.populate(REQUEST_POPULATE);
  } catch (err) {
    if (balanceId) await LeaveBalance.updateOne({ _id: balanceId }, { $inc: { pending: -days } });
    throw err;
  }
}

export function list(user: AuthUser, q: z.output<typeof s.listRequestsQuery>) {
  const extra: Record<string, unknown> = {};
  if (q.leaveTypeId) extra.leaveTypeId = q.leaveTypeId;
  if (q.from) extra.endDate = { $gte: q.from };
  if (q.to) extra.startDate = { $lte: q.to };
  return listRequests(LeaveRequest, user, q, extra, REQUEST_POPULATE);
}

export async function get(user: AuthUser, id: string) {
  const req = await LeaveRequest.findOne({ _id: id, companyId: user.companyId }).populate(REQUEST_POPULATE);
  if (!req) throw AppError.notFound("Leave request");
  await employeeScope(user, String((req.employeeId as unknown as { _id: unknown })._id));
  return req;
}

async function moveBalance(req: { companyId: unknown; employeeId: unknown; leaveTypeId: unknown; startDate: Date; days: number }, inc: Record<string, number>) {
  await LeaveBalance.updateOne(
    { companyId: req.companyId, employeeId: req.employeeId, leaveTypeId: req.leaveTypeId, year: req.startDate.getUTCFullYear() },
    { $inc: inc },
  );
}

export async function approve(user: AuthUser, id: string, note?: string) {
  const req = await decide(LeaveRequest, user, id, "APPROVED", note);
  await moveBalance(req, { pending: -req.days, used: req.days });
  return req.populate(REQUEST_POPULATE);
}

export async function reject(user: AuthUser, id: string, note?: string) {
  const req = await decide(LeaveRequest, user, id, "REJECTED", note);
  await moveBalance(req, { pending: -req.days });
  return req.populate(REQUEST_POPULATE);
}

export async function cancel(user: AuthUser, id: string) {
  const req = await cancelOwn(LeaveRequest, user, id);
  await moveBalance(req, { pending: -req.days });
  return req.populate(REQUEST_POPULATE);
}
