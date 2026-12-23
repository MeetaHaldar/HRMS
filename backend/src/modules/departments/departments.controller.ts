import type { z } from "zod";
import type { Ctx } from "../../utils/route";
import type { idParams } from "../../utils/validators";
import type * as s from "./departments.schema";
import * as service from "./departments.service";

type Id = z.output<typeof idParams>;
type Q<T extends z.ZodType> = Ctx<object, z.output<T>, object>;
type B<T extends z.ZodType, P = object> = Ctx<z.output<T>, object, P>;

export const listDepartments = async ({ companyId, query }: Q<typeof s.listDepartmentsQuery>) => service.listDepartments(companyId, query);
export const getDepartment = async ({ companyId, params }: Ctx<object, object, Id>) => ({ data: await service.getDepartment(companyId, params.id) });
export const createDepartment = async ({ user, body }: B<typeof s.createDepartmentBody>) => ({ data: await service.createDepartment(user, body) });
export const updateDepartment = async ({ user, params, body }: B<typeof s.updateDepartmentBody, Id>) => ({
  data: await service.updateDepartment(user, params.id, body),
});
export const deleteDepartment = async ({ companyId, params }: Ctx<object, object, Id>) => ({ data: await service.deleteDepartment(companyId, params.id) });

export const listDesignations = async ({ companyId, query }: Q<typeof s.listDesignationsQuery>) => service.listDesignations(companyId, query);
export const createDesignation = async ({ user, body }: B<typeof s.createDesignationBody>) => ({ data: await service.createDesignation(user, body) });
export const updateDesignation = async ({ user, params, body }: B<typeof s.updateDesignationBody, Id>) => ({
  data: await service.updateDesignation(user, params.id, body),
});
export const deleteDesignation = async ({ companyId, params }: Ctx<object, object, Id>) => ({ data: await service.deleteDesignation(companyId, params.id) });
