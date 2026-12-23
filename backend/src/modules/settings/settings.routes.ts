import { defineRoutes } from "../../utils/route";
import { ADMIN, STAFF } from "../../utils/roles";
import * as c from "./settings.controller";
import * as s from "./settings.schema";

const r = defineRoutes("/settings", "Settings");
r.get("/", { summary: "All company settings", roles: ADMIN }, c.get);
r.get("/policies", { summary: "Attendance, WFH and regularization policies", roles: STAFF }, c.getPolicies);
r.put("/work-shift", { summary: "Set work shift and working days", roles: ADMIN, body: s.workShiftBody }, c.updateWorkShift);
r.put("/wfh", { summary: "Set WFH policy", roles: ADMIN, body: s.wfhBody }, c.updateWfh);
r.put("/regularization", { summary: "Set regularization policy", roles: ADMIN, body: s.regularizationBody }, c.updateRegularization);
r.put("/pay-schedule", { summary: "Set pay schedule", roles: ADMIN, body: s.payScheduleBody }, c.updatePaySchedule);
r.put("/tax", { summary: "Set tax details", roles: ADMIN, body: s.taxBody }, c.updateTax);

export default r;
