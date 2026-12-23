import type { AuthUser } from "../../middleware/auth";
import { Company } from "../companies/company.model";
import { CompanySettings } from "./settings.model";

export async function getSettings(companyId: string) {
  // Upsert so every company always has a settings document with defaults.
  return CompanySettings.findOneAndUpdate(
    { companyId },
    { $setOnInsert: { companyId } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
}

export async function getTimeZone(companyId: string) {
  const c = await Company.findById(companyId, { timezone: 1 }).lean();
  return c?.timezone ?? "UTC";
}

type Section = "workShift" | "wfh" | "regularization" | "paySchedule" | "tax";

export async function updateSection(user: AuthUser, section: Section, values: Record<string, unknown>) {
  await getSettings(user.companyId as string);
  const $set: Record<string, unknown> = { updatedBy: user.id };
  for (const [k, v] of Object.entries(values)) $set[`${section}.${k}`] = v;
  return CompanySettings.findOneAndUpdate({ companyId: user.companyId }, { $set }, { new: true, runValidators: true });
}
