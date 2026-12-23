import type { z } from "zod";
import type { AuthUser } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { paginate, searchRegex } from "../../utils/pagination";
import { hashPassword } from "../../utils/password";
import { RefreshToken } from "../auth/token.model";
import { Company } from "../companies/company.model";
import { Department, Designation } from "../departments/department.model";
import { DocumentFile } from "../documents/document.model";
import { SalaryTemplate } from "../salary/salary.model";
import { User } from "../users/user.model";
import { assertCanView, reportingTreeIds, requireEmployee, visibleEmployeeIds } from "./employee.access";
import { Employee } from "./employee.model";
import type * as s from "./employees.schema";

export const EMPLOYEE_POPULATE = [
  { path: "departmentId", select: "name code" },
  { path: "designationId", select: "name code" },
  { path: "managerId", select: "code firstName lastName email" },
  { path: "salaryTemplateId", select: "name annualCtc" },
];

/** Ensures referenced department, designation, manager and template belong to the same company. */
async function assertRefs(companyId: string, body: Record<string, unknown>, selfId?: string) {
  const checks: [string, () => Promise<unknown>][] = [];
  if (body.departmentId) checks.push(["Department", () => Department.exists({ _id: body.departmentId, companyId })]);
  if (body.designationId) checks.push(["Designation", () => Designation.exists({ _id: body.designationId, companyId })]);
  if (body.salaryTemplateId) checks.push(["Salary template", () => SalaryTemplate.exists({ _id: body.salaryTemplateId, companyId })]);
  if (body.managerId) {
    if (selfId && String(body.managerId) === selfId) throw AppError.badRequest("An employee cannot manage themselves");
    checks.push(["Manager", () => Employee.exists({ _id: body.managerId, companyId, deletedAt: null })]);
  }
  for (const [name, check] of checks) if (!(await check())) throw AppError.badRequest(`${name} does not exist`);
  if (body.managerId && selfId) {
    // Prevent cycles: the new manager may not be someone who reports to this employee.
    const below = await reportingTreeIds(companyId, selfId);
    if (below.some((id) => String(id) === String(body.managerId))) throw AppError.badRequest("This would create a reporting cycle");
  }
}

async function assertCapacity(companyId: string) {
  const [company, count] = await Promise.all([
    Company.findById(companyId, { maxEmployees: 1 }).lean(),
    Employee.countDocuments({ companyId, deletedAt: null }),
  ]);
  if (company && count >= (company.maxEmployees ?? 0)) {
    throw AppError.conflict(`Employee limit of your plan reached (${company.maxEmployees})`);
  }
}

export async function list(user: AuthUser, q: z.output<typeof s.listEmployeesQuery>) {
  const visible = await visibleEmployeeIds(user);
  const filter: Record<string, unknown> = { companyId: user.companyId, deletedAt: null };
  if (visible) filter._id = { $in: visible };
  for (const k of ["departmentId", "designationId", "managerId", "salaryTemplateId", "status"] as const) if (q[k]) filter[k] = q[k];
  if (q.hasSalaryTemplate !== undefined) filter.salaryTemplateId = q.hasSalaryTemplate ? { $ne: null } : null;
  if (q.search) {
    const rx = searchRegex(q.search);
    filter.$or = [{ firstName: rx }, { lastName: rx }, { email: rx }, { code: rx }];
  }
  return paginate(Employee, filter, { ...q, populate: EMPLOYEE_POPULATE });
}

export async function get(user: AuthUser, id: string) {
  await assertCanView(user, id);
  const emp = await Employee.findOne({ _id: id, companyId: user.companyId, deletedAt: null }).populate(EMPLOYEE_POPULATE);
  if (!emp) throw AppError.notFound("Employee");
  const account = emp.userId ? await User.findById(emp.userId, { role: 1, isActive: 1, lastLoginAt: 1, email: 1 }) : null;
  return { ...emp.toJSON(), account };
}

export async function create(user: AuthUser, body: z.output<typeof s.createEmployeeBody>) {
  const companyId = user.companyId as string;
  const { account, ...data } = body;
  await assertRefs(companyId, data);
  await assertCapacity(companyId);
  if (account && (await User.exists({ email: data.email }))) throw AppError.conflict("A user with this email already exists");

  const emp = await Employee.create({ ...data, companyId, createdBy: user.id });
  if (account) {
    try {
      const u = await User.create({
        companyId,
        name: `${data.firstName} ${data.lastName}`.trim(),
        email: data.email,
        passwordHash: await hashPassword(account.password),
        role: account.role,
        employeeId: emp._id,
        createdBy: user.id,
      });
      emp.userId = u._id;
      await emp.save();
    } catch (err) {
      await Employee.deleteOne({ _id: emp._id });
      throw err;
    }
  }
  return get(user, String(emp._id));
}

export async function update(user: AuthUser, id: string, body: z.output<typeof s.updateEmployeeBody>) {
  const companyId = user.companyId as string;
  await assertRefs(companyId, body, id);
  const emp = await Employee.findOneAndUpdate(
    { _id: id, companyId, deletedAt: null },
    { $set: { ...body, updatedBy: user.id } },
    { new: true, runValidators: true },
  );
  if (!emp) throw AppError.notFound("Employee");
  if (emp.userId && (body.email || body.firstName || body.lastName !== undefined || body.status)) {
    const set: Record<string, unknown> = { name: `${emp.firstName} ${emp.lastName ?? ""}`.trim(), email: emp.email };
    if (body.status) set.isActive = body.status === "ACTIVE";
    await User.updateOne({ _id: emp.userId }, { $set: set });
    if (body.status === "INACTIVE") await RefreshToken.updateMany({ userId: emp.userId, revokedAt: null }, { revokedAt: new Date() });
  }
  return get(user, id);
}

export async function updateSelf(user: AuthUser, body: z.output<typeof s.updateSelfBody>) {
  const id = requireEmployee(user);
  const emp = await Employee.findOneAndUpdate({ _id: id, companyId: user.companyId, deletedAt: null }, { $set: { ...body, updatedBy: user.id } }, { new: true, runValidators: true });
  if (!emp) throw AppError.notFound("Employee");
  return get(user, id);
}

/** Soft delete: hide the employee, disable their login and move their reports up one level. */
export async function remove(user: AuthUser, id: string) {
  if (user.employeeId === id) throw AppError.badRequest("You cannot delete your own employee record");
  const emp = await Employee.findOneAndUpdate(
    { _id: id, companyId: user.companyId, deletedAt: null },
    { $set: { deletedAt: new Date(), status: "INACTIVE", updatedBy: user.id } },
    { new: true },
  );
  if (!emp) throw AppError.notFound("Employee");
  await Employee.updateMany({ companyId: user.companyId, managerId: emp._id, deletedAt: null }, { $set: { managerId: emp.managerId ?? null } });
  if (emp.userId) {
    await User.updateOne({ _id: emp.userId }, { isActive: false });
    await RefreshToken.updateMany({ userId: emp.userId, revokedAt: null }, { revokedAt: new Date() });
  }
  return { id, deletedAt: emp.deletedAt };
}

export async function reports(user: AuthUser, id: string, all = false) {
  await assertCanView(user, id);
  const filter = all
    ? { _id: { $in: await reportingTreeIds(user.companyId as string, id) } }
    : { managerId: id };
  return Employee.find({ companyId: user.companyId, deletedAt: null, ...filter }).sort({ firstName: 1 }).populate(EMPLOYEE_POPULATE);
}

export async function documents(user: AuthUser, id: string) {
  await assertCanView(user, id);
  return DocumentFile.find({ companyId: user.companyId, employeeId: id, deletedAt: null }).sort({ createdAt: -1 });
}
