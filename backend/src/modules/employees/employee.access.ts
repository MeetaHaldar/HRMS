import { Types } from "mongoose";
import type { AuthUser } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { Employee } from "./employee.model";

/** All employees below a manager (direct and indirect), excluding the manager. */
export async function reportingTreeIds(companyId: string, managerId: string): Promise<Types.ObjectId[]> {
  const result: Types.ObjectId[] = [];
  const seen = new Set<string>([managerId]);
  let frontier = [new Types.ObjectId(managerId)];
  for (let depth = 0; depth < 20 && frontier.length; depth++) {
    const rows = await Employee.find({ companyId, deletedAt: null, managerId: { $in: frontier } }, { _id: 1 }).lean();
    frontier = [];
    for (const r of rows) {
      const id = String(r._id);
      if (seen.has(id)) continue;
      seen.add(id);
      result.push(r._id);
      frontier.push(r._id);
    }
  }
  return result;
}

export function requireEmployee(user: AuthUser): string {
  if (!user.employeeId) throw AppError.badRequest("Your account is not linked to an employee profile");
  return user.employeeId;
}

/**
 * Employee ids the caller may see. `null` means unrestricted (HR).
 * MANAGER: self + reporting tree. EMPLOYEE: self only.
 */
export async function visibleEmployeeIds(user: AuthUser): Promise<Types.ObjectId[] | null> {
  if (user.role === "HR" || user.role === "SUPER_ADMIN") return null;
  if (!user.employeeId) return [];
  const self = new Types.ObjectId(user.employeeId);
  if (user.role === "EMPLOYEE") return [self];
  return [self, ...(await reportingTreeIds(user.companyId as string, user.employeeId))];
}

/** Builds an `employeeId` filter honouring visibility and an optional requested employee. */
export async function employeeScope(user: AuthUser, requested?: string) {
  const visible = await visibleEmployeeIds(user);
  if (requested) {
    if (visible && !visible.some((v) => String(v) === requested)) throw AppError.forbidden();
    return { employeeId: new Types.ObjectId(requested) };
  }
  return visible ? { employeeId: { $in: visible } } : {};
}

export async function assertCanView(user: AuthUser, employeeId: string) {
  const visible = await visibleEmployeeIds(user);
  if (visible && !visible.some((v) => String(v) === String(employeeId))) throw AppError.forbidden();
}

/** Who may approve requests of `employeeId`: HR, or the employee's direct manager (never self). */
export async function assertCanApprove(user: AuthUser, employeeId: string) {
  if (String(user.employeeId) === String(employeeId)) throw AppError.forbidden("You cannot approve your own request");
  if (user.role === "HR") return;
  if (user.role !== "MANAGER" || !user.employeeId) throw AppError.forbidden();
  const emp = await Employee.findOne({ _id: employeeId, companyId: user.companyId, deletedAt: null }, { managerId: 1 }).lean();
  if (!emp || String(emp.managerId) !== String(user.employeeId)) throw AppError.forbidden("Only the direct manager or HR can decide");
}
