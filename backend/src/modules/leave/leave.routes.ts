import { defineRoutes } from "../../utils/route";
import { ADMIN, ADMIN_MANAGER, STAFF } from "../../utils/roles";
import { emptyBody, idParams } from "../../utils/validators";
import { decisionBody } from "../../utils/workflow";
import * as c from "./leave.controller";
import * as s from "./leave.schema";

const r = defineRoutes("/leave", "Leave");
r.get("/types", { summary: "List leave types", roles: STAFF, query: s.listTypesQuery }, c.listTypes);
r.post("/types", { summary: "Create a leave type", roles: ADMIN, body: s.createTypeBody }, c.createType);
r.patch("/types/:id", { summary: "Update a leave type", roles: ADMIN, params: idParams, body: s.updateTypeBody }, c.updateType);
r.delete("/types/:id", { summary: "Delete (or deactivate, if used) a leave type", roles: ADMIN, params: idParams }, c.deleteType);

r.get("/balances", { summary: "Leave balances for a year (own by default)", roles: STAFF, query: s.balancesQuery }, c.balances);
r.patch("/balances/:id", { summary: "Adjust an allocation", roles: ADMIN, params: idParams, body: s.adjustBalanceBody }, c.adjustBalance);

r.post("/requests", { summary: "Apply for leave", roles: STAFF, body: s.applyBody }, c.apply);
r.get("/requests", { summary: "List leave requests (own, team or all)", roles: STAFF, query: s.listRequestsQuery }, c.list);
r.get("/requests/:id", { summary: "Get a leave request", roles: STAFF, params: idParams }, c.get);
r.post("/requests/:id/approve", { summary: "Approve (direct manager or HR)", roles: ADMIN_MANAGER, params: idParams, body: decisionBody, status: 200 }, c.approve);
r.post("/requests/:id/reject", { summary: "Reject (direct manager or HR)", roles: ADMIN_MANAGER, params: idParams, body: decisionBody, status: 200 }, c.reject);
r.post("/requests/:id/cancel", { summary: "Cancel own pending request", roles: STAFF, params: idParams, body: emptyBody, status: 200 }, c.cancel);

export default r;
