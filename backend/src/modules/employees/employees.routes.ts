import { defineRoutes } from "../../utils/route";
import { ADMIN, ADMIN_MANAGER, STAFF } from "../../utils/roles";
import { idParams } from "../../utils/validators";
import * as c from "./employees.controller";
import * as s from "./employees.schema";

const r = defineRoutes("/employees", "Employees");
r.get("/", { summary: "List employees (managers see their reporting tree)", roles: ADMIN_MANAGER, query: s.listEmployeesQuery }, c.list);
r.post("/", { summary: "Create an employee, optionally with a login", roles: ADMIN, body: s.createEmployeeBody }, c.create);
r.get("/me", { summary: "Own employee profile", roles: STAFF }, c.me);
r.patch("/me", { summary: "Update own contact details", roles: STAFF, body: s.updateSelfBody }, c.updateMe);
r.get("/:id", { summary: "Get an employee (self, reports or HR)", roles: STAFF, params: idParams }, c.get);
r.patch("/:id", { summary: "Update an employee", roles: ADMIN, params: idParams, body: s.updateEmployeeBody }, c.update);
r.delete("/:id", { summary: "Soft-delete an employee", roles: ADMIN, params: idParams }, c.remove);
r.get("/:id/reports", { summary: "Direct (or all) reports", roles: STAFF, params: idParams, query: s.reportsQuery }, c.reports);
r.get("/:id/documents", { summary: "Documents attached to an employee", roles: STAFF, params: idParams }, c.documents);

export default r;
