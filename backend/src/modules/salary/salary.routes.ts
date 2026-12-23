import { defineRoutes } from "../../utils/route";
import { ADMIN } from "../../utils/roles";
import { idParams } from "../../utils/validators";
import * as c from "./salary.controller";
import * as s from "./salary.schema";

const r = defineRoutes("/salary", "Salary");
r.get("/components", { summary: "List salary components", roles: ADMIN, query: s.listComponentsQuery }, c.listComponents);
r.post("/components", { summary: "Create a salary component", roles: ADMIN, body: s.createComponentBody }, c.createComponent);
r.get("/components/:id", { summary: "Get a salary component", roles: ADMIN, params: idParams }, c.getComponent);
r.patch("/components/:id", { summary: "Update a salary component", roles: ADMIN, params: idParams, body: s.updateComponentBody }, c.updateComponent);
r.delete("/components/:id", { summary: "Delete an unused salary component", roles: ADMIN, params: idParams }, c.deleteComponent);

r.get("/templates", { summary: "List salary templates", roles: ADMIN, query: s.listTemplatesQuery }, c.listTemplates);
r.post("/templates", { summary: "Create a salary template", roles: ADMIN, body: s.createTemplateBody }, c.createTemplate);
r.get("/templates/:id", { summary: "Template with monthly breakdown", roles: ADMIN, params: idParams }, c.getTemplate);
r.patch("/templates/:id", { summary: "Update a salary template", roles: ADMIN, params: idParams, body: s.updateTemplateBody }, c.updateTemplate);
r.delete("/templates/:id", { summary: "Delete an unassigned salary template", roles: ADMIN, params: idParams }, c.deleteTemplate);

export default r;
