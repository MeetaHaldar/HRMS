import type { z } from "zod";
import type { AuthUser } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { paginate, searchRegex } from "../../utils/pagination";
import { hashPassword } from "../../utils/password";
import { RefreshToken } from "../auth/token.model";
import { Employee } from "../employees/employee.model";
import { User } from "./user.model";
import type * as s from "./users.schema";

/** Users the actor may manage: SUPER_ADMIN sees all, HR only their company. */
const scope = (actor: AuthUser, companyId?: string) =>
  actor.role === "SUPER_ADMIN" ? (companyId ? { companyId } : {}) : { companyId: actor.companyId };

export async function list(actor: AuthUser, q: z.output<typeof s.listUsersQuery>) {
  const filter: Record<string, unknown> = { ...scope(actor, q.companyId) };
  if (q.role) filter.role = q.role;
  if (q.isActive !== undefined) filter.isActive = q.isActive;
  if (q.search) filter.$or = [{ name: searchRegex(q.search) }, { email: searchRegex(q.search) }];
  return paginate(User, filter, q);
}

async function findScoped(actor: AuthUser, id: string) {
  const user = await User.findOne({ _id: id, ...scope(actor) });
  if (!user) throw AppError.notFound("User");
  return user;
}

export const get = findScoped;

export async function create(actor: AuthUser, body: z.output<typeof s.createUserBody>) {
  let companyId: string | null;
  if (actor.role === "SUPER_ADMIN") {
    if (body.role === "SUPER_ADMIN") companyId = null;
    else if (!body.companyId) throw AppError.badRequest("companyId is required for company users");
    else companyId = body.companyId;
  } else {
    if (body.role === "SUPER_ADMIN") throw AppError.forbidden("Cannot create platform administrators");
    if (body.companyId && body.companyId !== actor.companyId) throw AppError.forbidden();
    companyId = actor.companyId;
  }
  if (["MANAGER", "EMPLOYEE"].includes(body.role) && !body.employeeId) {
    throw AppError.badRequest("employeeId is required for MANAGER and EMPLOYEE accounts");
  }
  if (body.employeeId) {
    const emp = await Employee.findOne({ _id: body.employeeId, companyId, deletedAt: null });
    if (!emp) throw AppError.notFound("Employee");
    if (emp.userId) throw AppError.conflict("Employee already has a user account");
  }
  const user = await User.create({
    name: body.name,
    email: body.email,
    passwordHash: await hashPassword(body.password),
    role: body.role,
    companyId,
    employeeId: body.employeeId ?? null,
    createdBy: actor.id,
  });
  if (body.employeeId) await Employee.updateOne({ _id: body.employeeId }, { userId: user._id });
  return user;
}

export async function update(actor: AuthUser, id: string, body: z.output<typeof s.updateUserBody>) {
  const user = await findScoped(actor, id);
  if (String(user._id) === actor.id && (body.role || body.isActive === false)) {
    throw AppError.badRequest("You cannot change your own role or deactivate yourself");
  }
  if (body.role === "SUPER_ADMIN" || user.role === "SUPER_ADMIN") {
    if (actor.role !== "SUPER_ADMIN") throw AppError.forbidden();
    if (user.companyId || body.role !== undefined) throw AppError.badRequest("Platform roles cannot be changed");
  }
  if (body.role && ["MANAGER", "EMPLOYEE"].includes(body.role) && !user.employeeId) {
    throw AppError.badRequest("User must be linked to an employee for this role");
  }
  Object.assign(user, body, { updatedBy: actor.id });
  await user.save();
  // Role or status changes take effect at next refresh: revoke refresh tokens now.
  if (body.role || body.isActive === false) {
    await RefreshToken.updateMany({ userId: user._id, revokedAt: null }, { revokedAt: new Date() });
  }
  return user;
}
