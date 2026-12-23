import { Types, type Model, type PopulateOptions } from "mongoose";
import type { AuthUser } from "../middleware/auth";
import { employeeScope } from "../modules/employees/employee.access";
import { Employee } from "../modules/employees/employee.model";
import { AppError } from "./AppError";
import { paginate, type ListOpts } from "./pagination";

interface RequestListQuery extends ListOpts {
  status?: string;
  employeeId?: string;
  actionable?: boolean;
}

/**
 * Lists workflow requests the caller may see. `actionable` narrows to requests the
 * caller can decide: a manager's direct reports, or everyone except HR themselves.
 */
export async function listRequests<T>(
  model: Model<T>,
  user: AuthUser,
  q: RequestListQuery,
  extra: Record<string, unknown>,
  populate: PopulateOptions[],
) {
  const filter: Record<string, unknown> = { companyId: user.companyId, ...(await employeeScope(user, q.employeeId)), ...extra };
  if (q.actionable) {
    if (user.role === "EMPLOYEE") throw AppError.forbidden();
    if (user.role === "MANAGER") {
      const direct = await Employee.find({ companyId: user.companyId, managerId: user.employeeId, deletedAt: null }, { _id: 1 }).lean();
      const ids = direct.map((d) => d._id).filter((id) => !q.employeeId || String(id) === q.employeeId);
      filter.employeeId = { $in: ids };
    } else if (user.employeeId && !q.employeeId) {
      filter.employeeId = { $ne: new Types.ObjectId(user.employeeId) };
    }
  }
  if (q.status) filter.status = q.status;
  return paginate(model, filter, { ...q, populate });
}
