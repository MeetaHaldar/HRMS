import type { z } from "zod";
import type { Ctx } from "../../utils/route";
import type { idParams } from "../../utils/validators";
import type * as s from "./salary.schema";
import * as service from "./salary.service";

type Id = z.output<typeof idParams>;
type ById = Ctx<object, object, Id>;

export const listComponents = async ({ companyId, query }: Ctx<object, z.output<typeof s.listComponentsQuery>, object>) =>
  service.listComponents(companyId, query);
export const getComponent = async ({ companyId, params }: ById) => ({ data: await service.getComponent(companyId, params.id) });
export const createComponent = async ({ user, body }: Ctx<z.output<typeof s.createComponentBody>, object, object>) => ({
  data: await service.createComponent(user, body),
});
export const updateComponent = async ({ user, params, body }: Ctx<z.output<typeof s.updateComponentBody>, object, Id>) => ({
  data: await service.updateComponent(user, params.id, body),
});
export const deleteComponent = async ({ user, params }: ById) => ({ data: await service.deleteComponent(user, params.id) });

export const listTemplates = async ({ companyId, query }: Ctx<object, z.output<typeof s.listTemplatesQuery>, object>) =>
  service.listTemplates(companyId, query);
export const getTemplate = async ({ companyId, params }: ById) => ({ data: await service.getTemplate(companyId, params.id) });
export const createTemplate = async ({ user, body }: Ctx<z.output<typeof s.createTemplateBody>, object, object>) => ({
  data: await service.createTemplate(user, body),
});
export const updateTemplate = async ({ user, params, body }: Ctx<z.output<typeof s.updateTemplateBody>, object, Id>) => ({
  data: await service.updateTemplate(user, params.id, body),
});
export const deleteTemplate = async ({ user, params }: ById) => ({ data: await service.deleteTemplate(user, params.id) });
