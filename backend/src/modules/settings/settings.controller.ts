import type { z } from "zod";
import { AppError } from "../../utils/AppError";
import type { Ctx } from "../../utils/route";
import { Employee } from "../employees/employee.model";
import type * as s from "./settings.schema";
import * as service from "./settings.service";

type B<T extends z.ZodType> = Ctx<z.output<T>, object, object>;

export const get = async ({ companyId }: Ctx<object, object, object>) => ({ data: await service.getSettings(companyId) });

/** Policies every employee needs to see (no tax or payroll details). */
export const getPolicies = async ({ companyId }: Ctx<object, object, object>) => {
  const st = await service.getSettings(companyId);
  return { data: { workShift: st.workShift, wfh: st.wfh, regularization: st.regularization } };
};

export const updateWorkShift = async ({ user, body }: B<typeof s.workShiftBody>) => ({ data: await service.updateSection(user, "workShift", body) });
export const updateWfh = async ({ user, body }: B<typeof s.wfhBody>) => ({ data: await service.updateSection(user, "wfh", body) });
export const updateRegularization = async ({ user, body }: B<typeof s.regularizationBody>) => ({
  data: await service.updateSection(user, "regularization", body),
});
export const updatePaySchedule = async ({ user, body }: B<typeof s.payScheduleBody>) => ({
  data: await service.updateSection(user, "paySchedule", body),
});
export const updateTax = async ({ user, body }: B<typeof s.taxBody>) => {
  if (body.deductorEmployeeId && !(await Employee.exists({ _id: body.deductorEmployeeId, companyId: user.companyId, deletedAt: null }))) {
    throw AppError.badRequest("Deductor employee does not exist");
  }
  return { data: await service.updateSection(user, "tax", body) };
};
