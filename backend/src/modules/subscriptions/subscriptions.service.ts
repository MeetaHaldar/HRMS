import type { z } from "zod";
import type { AuthUser } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { toDay } from "../../utils/dates";
import { paginate, searchRegex } from "../../utils/pagination";
import { Company } from "../companies/company.model";
import { CompanySubscription, SubscriptionPlan } from "./subscription.model";
import type * as s from "./subscriptions.schema";

export const finalPrice = (p: { price: number; discountPercent?: number | null }) =>
  Math.round(p.price * (1 - (p.discountPercent ?? 0) / 100) * 100) / 100;

export async function listPlans(user: AuthUser, q: z.output<typeof s.listPlansQuery>) {
  const filter: Record<string, unknown> = {};
  if (q.duration) filter.duration = q.duration;
  // Company users only see plans that are on sale.
  if (user.role !== "SUPER_ADMIN") filter.isActive = true;
  else if (q.isActive !== undefined) filter.isActive = q.isActive;
  const page = await paginate(SubscriptionPlan, filter, q);
  return { data: page.data.map((p) => ({ ...p.toJSON(), finalPrice: finalPrice(p) })), meta: page.meta };
}

export const createPlan = (actor: AuthUser, body: z.output<typeof s.createPlanBody>) =>
  SubscriptionPlan.create({ ...body, createdBy: actor.id });

export async function updatePlan(actor: AuthUser, id: string, body: Record<string, unknown>) {
  const plan = await SubscriptionPlan.findByIdAndUpdate(id, { $set: { ...body, updatedBy: actor.id } }, { new: true, runValidators: true });
  if (!plan) throw AppError.notFound("Plan");
  return plan;
}

export async function deletePlan(id: string) {
  if (await CompanySubscription.exists({ planId: id })) {
    // Keep history intact: plans that were sold are retired, not deleted.
    const plan = await SubscriptionPlan.findByIdAndUpdate(id, { isActive: false }, { new: true });
    if (!plan) throw AppError.notFound("Plan");
    return { id, retired: true };
  }
  const res = await SubscriptionPlan.deleteOne({ _id: id });
  if (!res.deletedCount) throw AppError.notFound("Plan");
  return { id, deleted: true };
}

export async function assign(actor: AuthUser, body: z.output<typeof s.assignBody>) {
  const [company, plan] = await Promise.all([Company.findById(body.companyId), SubscriptionPlan.findById(body.planId)]);
  if (!company) throw AppError.notFound("Company");
  if (!plan || !plan.isActive) throw AppError.notFound("Plan");
  const startDate = body.startDate ?? toDay(new Date());
  const endDate = new Date(startDate);
  if (plan.duration === "YEARLY") endDate.setUTCFullYear(endDate.getUTCFullYear() + 1);
  else endDate.setUTCMonth(endDate.getUTCMonth() + 1);
  endDate.setUTCDate(endDate.getUTCDate() - 1);

  const sub = await CompanySubscription.create({
    companyId: company._id,
    planId: plan._id,
    planTitle: plan.title,
    startDate,
    endDate,
    amount: finalPrice(plan),
    maxEmployees: plan.maxEmployees,
    createdBy: actor.id,
  });
  company.maxEmployees = plan.maxEmployees;
  await company.save();
  return sub;
}

export async function cancel(actor: AuthUser, id: string) {
  const sub = await CompanySubscription.findByIdAndUpdate(id, { status: "CANCELLED", updatedBy: actor.id }, { new: true });
  if (!sub) throw AppError.notFound("Subscription");
  return sub;
}

export async function listSubscriptions(q: z.output<typeof s.listSubscriptionsQuery>) {
  const filter: Record<string, unknown> = {};
  if (q.companyId) filter.companyId = q.companyId;
  if (q.active !== undefined) {
    const now = new Date();
    Object.assign(filter, q.active ? { status: "ACTIVE", endDate: { $gte: now } } : { $or: [{ status: "CANCELLED" }, { endDate: { $lt: now } }] });
  }
  if (q.search) {
    const ids = await Company.find({ name: searchRegex(q.search) }, { _id: 1 }).lean();
    filter.companyId = { $in: ids.map((c) => c._id) };
  }
  return paginate(CompanySubscription, filter, { ...q, populate: { path: "companyId", select: "name subdomain email" } });
}

export async function history(companyId: string, q: z.output<typeof s.historyQuery>) {
  return paginate(CompanySubscription, { companyId }, q);
}
