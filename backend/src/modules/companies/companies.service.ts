import type { z } from "zod";
import type { AuthUser } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { paginate, searchRegex } from "../../utils/pagination";
import { hashPassword } from "../../utils/password";
import { Employee } from "../employees/employee.model";
import { getSettings } from "../settings/settings.service";
import { CompanySubscription } from "../subscriptions/subscription.model";
import { User } from "../users/user.model";
import { Company } from "./company.model";
import type * as s from "./companies.schema";

export async function currentSubscription(companyId: unknown) {
  const now = new Date();
  return CompanySubscription.findOne({ companyId, status: "ACTIVE", startDate: { $lte: now }, endDate: { $gte: now } }).sort({ endDate: -1 });
}

export async function create(actor: AuthUser, body: z.output<typeof s.createCompanyBody>) {
  const { admin, ...data } = body;
  if (await User.exists({ email: admin.email })) throw AppError.conflict("Admin email is already registered");
  const company = await Company.create({ ...data, createdBy: actor.id });
  try {
    const user = await User.create({
      companyId: company._id,
      name: admin.name,
      email: admin.email,
      passwordHash: await hashPassword(admin.password),
      role: "HR",
      createdBy: actor.id,
    });
    await getSettings(String(company._id));
    return { ...company.toJSON(), admin: user.toJSON() };
  } catch (err) {
    // No multi-document transaction (standalone MongoDB): compensate instead.
    await Company.deleteOne({ _id: company._id });
    throw err;
  }
}

export async function list(q: z.output<typeof s.listCompaniesQuery>) {
  const filter: Record<string, unknown> = {};
  if (q.isActive !== undefined) filter.isActive = q.isActive;
  if (q.search) filter.$or = [{ name: searchRegex(q.search) }, { subdomain: searchRegex(q.search) }, { email: searchRegex(q.search) }];
  const page = await paginate(Company, filter, q);
  const ids = page.data.map((c) => c._id);
  const [counts, subs] = await Promise.all([
    Employee.aggregate<{ _id: unknown; n: number }>([
      { $match: { companyId: { $in: ids }, deletedAt: null } },
      { $group: { _id: "$companyId", n: { $sum: 1 } } },
    ]),
    CompanySubscription.find({ companyId: { $in: ids }, status: "ACTIVE", endDate: { $gte: new Date() } }).sort({ endDate: -1 }),
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c.n]));
  const subMap = new Map<string, unknown>();
  for (const sub of subs) if (!subMap.has(String(sub.companyId))) subMap.set(String(sub.companyId), sub.toJSON());
  return {
    data: page.data.map((c) => ({ ...c.toJSON(), employeeCount: countMap.get(String(c._id)) ?? 0, subscription: subMap.get(String(c._id)) ?? null })),
    meta: page.meta,
  };
}

export async function get(id: string) {
  const company = await Company.findById(id);
  if (!company) throw AppError.notFound("Company");
  const [admins, employeeCount, subscription] = await Promise.all([
    User.find({ companyId: id, role: "HR" }),
    Employee.countDocuments({ companyId: id, deletedAt: null }),
    currentSubscription(id),
  ]);
  return { ...company.toJSON(), admins, employeeCount, subscription };
}

export async function update(actor: AuthUser, id: string, body: Record<string, unknown>) {
  const company = await Company.findByIdAndUpdate(id, { $set: { ...body, updatedBy: actor.id } }, { new: true, runValidators: true });
  if (!company) throw AppError.notFound("Company");
  return company;
}

export async function deactivate(actor: AuthUser, id: string) {
  return update(actor, id, { isActive: false });
}
