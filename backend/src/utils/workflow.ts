import type { Model } from "mongoose";
import { z } from "zod";
import type { AuthUser } from "../middleware/auth";
import { assertCanApprove } from "../modules/employees/employee.access";
import { AppError } from "./AppError";

export const decisionBody = z.strictObject({ note: z.string().trim().max(500).optional() });

interface RequestDoc {
  _id: unknown;
  employeeId: unknown;
  status: string;
}

/**
 * Shared approval workflow for leave, WFH and regularization requests.
 * The PENDING -> decided transition is a single conditional update, so two
 * approvers acting at once cannot both succeed.
 */
export async function decide<T>(
  model: Model<T>,
  user: AuthUser,
  id: string,
  decision: "APPROVED" | "REJECTED",
  note?: string,
) {
  const req = (await model.findOne({ _id: id, companyId: user.companyId }).lean()) as unknown as RequestDoc | null;
  if (!req) throw AppError.notFound("Request");
  await assertCanApprove(user, String(req.employeeId));
  if (req.status !== "PENDING") throw AppError.conflict(`Request is already ${req.status.toLowerCase()}`);
  const updated = await model.findOneAndUpdate(
    { _id: id, companyId: user.companyId, status: "PENDING" },
    { $set: { status: decision, decidedBy: user.id, decidedAt: new Date(), decisionNote: note ?? null, updatedBy: user.id } },
    { new: true },
  );
  if (!updated) throw AppError.conflict("Request was already decided");
  return updated;
}

/** The requester withdraws their own pending request. */
export async function cancelOwn<T>(model: Model<T>, user: AuthUser, id: string) {
  const updated = await model.findOneAndUpdate(
    { _id: id, companyId: user.companyId, employeeId: user.employeeId, status: "PENDING" },
    { $set: { status: "CANCELLED", updatedBy: user.id } },
    { new: true },
  );
  if (!updated) {
    const exists = await model.exists({ _id: id, companyId: user.companyId, employeeId: user.employeeId });
    throw exists ? AppError.conflict("Only pending requests can be cancelled") : AppError.notFound("Request");
  }
  return updated;
}

/** Rejects requests that overlap an existing pending or approved one. */
export async function assertNoOverlap<T>(model: Model<T>, companyId: string, employeeId: string, start: Date, end: Date) {
  const clash = await model.exists({
    companyId,
    employeeId,
    status: { $in: ["PENDING", "APPROVED"] },
    startDate: { $lte: end },
    endDate: { $gte: start },
  });
  if (clash) throw AppError.conflict("You already have a request covering these dates");
}
