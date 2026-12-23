import { Types } from "mongoose";
import type { z } from "zod";
import type { AuthUser } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { paginate, searchRegex } from "../../utils/pagination";
import { Employee } from "../employees/employee.model";
import { Department, Designation } from "./department.model";
import type * as s from "./departments.schema";

const search = (q?: string) => (q ? { $or: [{ name: searchRegex(q) }, { code: searchRegex(q) }] } : {});

export async function listDepartments(companyId: string, q: z.output<typeof s.listDepartmentsQuery>) {
  const page = await paginate(Department, { companyId, ...search(q.search) }, q);
  const counts = await Employee.aggregate<{ _id: unknown; n: number }>([
    // Aggregation does not cast strings, so the tenant id must be an ObjectId.
    { $match: { companyId: new Types.ObjectId(companyId), deletedAt: null, departmentId: { $in: page.data.map((d) => d._id) } } },
    { $group: { _id: "$departmentId", n: { $sum: 1 } } },
  ]);
  const map = new Map(counts.map((c) => [String(c._id), c.n]));
  return { data: page.data.map((d) => ({ ...d.toJSON(), employeeCount: map.get(String(d._id)) ?? 0 })), meta: page.meta };
}

export async function getDepartment(companyId: string, id: string) {
  const d = await Department.findOne({ _id: id, companyId });
  if (!d) throw AppError.notFound("Department");
  return d;
}

export const createDepartment = (user: AuthUser, body: z.output<typeof s.createDepartmentBody>) =>
  Department.create({ ...body, companyId: user.companyId, createdBy: user.id });

export async function updateDepartment(user: AuthUser, id: string, body: Record<string, unknown>) {
  const d = await Department.findOneAndUpdate({ _id: id, companyId: user.companyId }, { $set: { ...body, updatedBy: user.id } }, { new: true, runValidators: true });
  if (!d) throw AppError.notFound("Department");
  return d;
}

export async function deleteDepartment(companyId: string, id: string) {
  if (await Employee.exists({ companyId, departmentId: id, deletedAt: null })) {
    throw AppError.conflict("Department has employees; reassign them first");
  }
  const res = await Department.deleteOne({ _id: id, companyId });
  if (!res.deletedCount) throw AppError.notFound("Department");
  await Designation.updateMany({ companyId, departmentId: id }, { departmentId: null });
  return { id };
}

export async function listDesignations(companyId: string, q: z.output<typeof s.listDesignationsQuery>) {
  const filter: Record<string, unknown> = { companyId, ...search(q.search) };
  if (q.departmentId) filter.departmentId = q.departmentId;
  return paginate(Designation, filter, { ...q, populate: { path: "departmentId", select: "name code" } });
}

async function assertDepartment(companyId: string, departmentId?: string | null) {
  if (departmentId && !(await Department.exists({ _id: departmentId, companyId }))) throw AppError.badRequest("Department does not exist");
}

export async function createDesignation(user: AuthUser, body: z.output<typeof s.createDesignationBody>) {
  await assertDepartment(user.companyId as string, body.departmentId);
  return Designation.create({ ...body, companyId: user.companyId, createdBy: user.id });
}

export async function updateDesignation(user: AuthUser, id: string, body: z.output<typeof s.updateDesignationBody>) {
  await assertDepartment(user.companyId as string, body.departmentId);
  const d = await Designation.findOneAndUpdate({ _id: id, companyId: user.companyId }, { $set: { ...body, updatedBy: user.id } }, { new: true, runValidators: true });
  if (!d) throw AppError.notFound("Designation");
  return d;
}

export async function deleteDesignation(companyId: string, id: string) {
  if (await Employee.exists({ companyId, designationId: id, deletedAt: null })) {
    throw AppError.conflict("Designation is assigned to employees; reassign them first");
  }
  const res = await Designation.deleteOne({ _id: id, companyId });
  if (!res.deletedCount) throw AppError.notFound("Designation");
  return { id };
}
