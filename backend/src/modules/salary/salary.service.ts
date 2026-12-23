import { Types } from "mongoose";
import type { z } from "zod";
import type { AuthUser } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { paginate, searchRegex } from "../../utils/pagination";
import { Employee } from "../employees/employee.model";
import { breakdown, type ComponentLike } from "./salary.calc";
import { SalaryComponent, SalaryTemplate } from "./salary.model";
import type * as s from "./salary.schema";

// ---- Components ---------------------------------------------------------------

export function listComponents(companyId: string, q: z.output<typeof s.listComponentsQuery>) {
  const filter: Record<string, unknown> = { companyId };
  if (q.kind) filter.kind = q.kind;
  if (q.isActive !== undefined) filter.isActive = q.isActive;
  if (q.search) filter.$or = [{ name: searchRegex(q.search) }, { code: searchRegex(q.search) }];
  return paginate(SalaryComponent, filter, q);
}

export async function getComponent(companyId: string, id: string) {
  const c = await SalaryComponent.findOne({ _id: id, companyId });
  if (!c) throw AppError.notFound("Salary component");
  return c;
}

export async function createComponent(user: AuthUser, body: z.output<typeof s.createComponentBody>) {
  if (body.isBasic && (await SalaryComponent.exists({ companyId: user.companyId, isBasic: true }))) {
    throw AppError.conflict("A basic salary component already exists");
  }
  return SalaryComponent.create({ ...body, companyId: user.companyId, createdBy: user.id });
}

export async function updateComponent(user: AuthUser, id: string, body: z.output<typeof s.updateComponentBody>) {
  const c = await getComponent(user.companyId as string, id);
  Object.assign(c, body, { updatedBy: user.id });
  if (c.isBasic && c.calculationType === "PERCENT_OF_BASIC") throw AppError.badRequest("Basic cannot be a percentage of itself");
  if (c.calculationType !== "FIXED" && c.value > 100) throw AppError.badRequest("Percentage cannot exceed 100");
  return c.save();
}

export async function deleteComponent(user: AuthUser, id: string) {
  if (await SalaryTemplate.exists({ companyId: user.companyId, componentIds: id })) {
    throw AppError.conflict("Component is used by a salary template; remove it from templates first");
  }
  const res = await SalaryComponent.deleteOne({ _id: id, companyId: user.companyId });
  if (!res.deletedCount) throw AppError.notFound("Salary component");
  return { id };
}

// ---- Templates ----------------------------------------------------------------

async function assertComponents(companyId: string, ids: string[]) {
  const unique = [...new Set(ids)];
  const count = await SalaryComponent.countDocuments({ companyId, _id: { $in: unique }, isActive: true });
  if (count !== unique.length) throw AppError.badRequest("Some components do not exist or are inactive");
  return unique;
}

export async function listTemplates(companyId: string, q: z.output<typeof s.listTemplatesQuery>) {
  const filter: Record<string, unknown> = { companyId };
  if (q.isActive !== undefined) filter.isActive = q.isActive;
  if (q.search) filter.name = searchRegex(q.search);
  const page = await paginate(SalaryTemplate, filter, q);
  const counts = await Employee.aggregate<{ _id: unknown; n: number }>([
    { $match: { companyId: new Types.ObjectId(companyId), deletedAt: null, salaryTemplateId: { $in: page.data.map((t) => t._id) } } },
    { $group: { _id: "$salaryTemplateId", n: { $sum: 1 } } },
  ]);
  const map = new Map(counts.map((c) => [String(c._id), c.n]));
  return { data: page.data.map((t) => ({ ...t.toJSON(), employeeCount: map.get(String(t._id)) ?? 0 })), meta: page.meta };
}

export async function getTemplate(companyId: string, id: string) {
  const t = await SalaryTemplate.findOne({ _id: id, companyId }).populate("componentIds");
  if (!t) throw AppError.notFound("Salary template");
  const components = t.componentIds as unknown as ComponentLike[];
  return { ...t.toJSON(), components, breakdown: breakdown(t.annualCtc, components) };
}

export async function createTemplate(user: AuthUser, body: z.output<typeof s.createTemplateBody>) {
  const componentIds = await assertComponents(user.companyId as string, body.componentIds);
  const t = await SalaryTemplate.create({ ...body, componentIds, companyId: user.companyId, createdBy: user.id });
  return getTemplate(user.companyId as string, String(t._id));
}

export async function updateTemplate(user: AuthUser, id: string, body: z.output<typeof s.updateTemplateBody>) {
  const set: Record<string, unknown> = { ...body, updatedBy: user.id };
  if (body.componentIds) set.componentIds = await assertComponents(user.companyId as string, body.componentIds);
  const t = await SalaryTemplate.findOneAndUpdate({ _id: id, companyId: user.companyId }, { $set: set }, { new: true, runValidators: true });
  if (!t) throw AppError.notFound("Salary template");
  return getTemplate(user.companyId as string, id);
}

export async function deleteTemplate(user: AuthUser, id: string) {
  if (await Employee.exists({ companyId: user.companyId, salaryTemplateId: id, deletedAt: null })) {
    throw AppError.conflict("Template is assigned to employees; reassign them first");
  }
  const res = await SalaryTemplate.deleteOne({ _id: id, companyId: user.companyId });
  if (!res.deletedCount) throw AppError.notFound("Salary template");
  return { id };
}
