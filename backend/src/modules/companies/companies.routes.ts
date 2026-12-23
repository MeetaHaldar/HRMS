import { defineRoutes } from "../../utils/route";
import { ADMIN, PLATFORM, STAFF } from "../../utils/roles";
import { idParams } from "../../utils/validators";
import * as c from "./companies.controller";
import * as s from "./companies.schema";

const r = defineRoutes("/companies", "Companies");

r.get("/me", { summary: "Own company profile", roles: STAFF }, c.getMine);
r.patch("/me", { summary: "Update own company profile", roles: ADMIN, body: s.updateMyCompanyBody }, c.updateMine);
r.get("/", { summary: "List companies", roles: PLATFORM, query: s.listCompaniesQuery }, c.list);
r.post("/", { summary: "Register a company and its HR admin", roles: PLATFORM, body: s.createCompanyBody }, c.create);
r.get("/:id", { summary: "Get a company", roles: PLATFORM, params: idParams }, c.get);
r.patch("/:id", { summary: "Update a company", roles: PLATFORM, params: idParams, body: s.updateCompanyBody }, c.update);
r.delete("/:id", { summary: "Deactivate a company", roles: PLATFORM, params: idParams }, c.deactivate);

export default r;
