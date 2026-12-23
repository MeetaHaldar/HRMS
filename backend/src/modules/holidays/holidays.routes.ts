import { defineRoutes } from "../../utils/route";
import { ADMIN, STAFF } from "../../utils/roles";
import { idParams } from "../../utils/validators";
import * as c from "./holidays.controller";
import * as s from "./holidays.schema";

const r = defineRoutes("/holidays", "Holidays");
r.get("/", { summary: "Company holiday calendar", roles: STAFF, query: s.listHolidaysQuery }, c.list);
r.post("/", { summary: "Add a holiday", roles: ADMIN, body: s.createHolidayBody }, c.create);
r.patch("/:id", { summary: "Update a holiday", roles: ADMIN, params: idParams, body: s.updateHolidayBody }, c.update);
r.delete("/:id", { summary: "Delete a holiday", roles: ADMIN, params: idParams }, c.remove);

export default r;
