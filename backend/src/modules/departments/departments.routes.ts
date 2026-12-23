import { defineRoutes } from "../../utils/route";
import { ADMIN, STAFF } from "../../utils/roles";
import { idParams } from "../../utils/validators";
import * as c from "./departments.controller";
import * as s from "./departments.schema";

export const departments = defineRoutes("/departments", "Departments");
departments.get("/", { summary: "List departments", roles: STAFF, query: s.listDepartmentsQuery }, c.listDepartments);
departments.post("/", { summary: "Create a department", roles: ADMIN, body: s.createDepartmentBody }, c.createDepartment);
departments.get("/:id", { summary: "Get a department", roles: STAFF, params: idParams }, c.getDepartment);
departments.patch("/:id", { summary: "Update a department", roles: ADMIN, params: idParams, body: s.updateDepartmentBody }, c.updateDepartment);
departments.delete("/:id", { summary: "Delete an empty department", roles: ADMIN, params: idParams }, c.deleteDepartment);

export const designations = defineRoutes("/designations", "Designations");
designations.get("/", { summary: "List designations", roles: STAFF, query: s.listDesignationsQuery }, c.listDesignations);
designations.post("/", { summary: "Create a designation", roles: ADMIN, body: s.createDesignationBody }, c.createDesignation);
designations.patch("/:id", { summary: "Update a designation", roles: ADMIN, params: idParams, body: s.updateDesignationBody }, c.updateDesignation);
designations.delete("/:id", { summary: "Delete an unused designation", roles: ADMIN, params: idParams }, c.deleteDesignation);
