import { defineRoutes } from "../../utils/route";
import { ADMIN_MANAGER, STAFF } from "../../utils/roles";
import { emptyBody, idParams } from "../../utils/validators";
import { decisionBody } from "../../utils/workflow";
import * as c from "./wfh.controller";
import * as s from "./wfh.schema";

const r = defineRoutes("/wfh", "Work from home");
r.post("/", { summary: "Request work from home", roles: STAFF, body: s.applyBody }, c.apply);
r.get("/", { summary: "List WFH requests (own, team or all)", roles: STAFF, query: s.listQuerySchema }, c.list);
r.get("/summary", { summary: "Monthly WFH allowance and usage", roles: STAFF, query: s.summaryQuery }, c.summary);
r.get("/:id", { summary: "Get a WFH request", roles: STAFF, params: idParams }, c.get);
r.post("/:id/approve", { summary: "Approve (direct manager or HR)", roles: ADMIN_MANAGER, params: idParams, body: decisionBody, status: 200 }, c.approve);
r.post("/:id/reject", { summary: "Reject (direct manager or HR)", roles: ADMIN_MANAGER, params: idParams, body: decisionBody, status: 200 }, c.reject);
r.post("/:id/cancel", { summary: "Cancel own pending request", roles: STAFF, params: idParams, body: emptyBody, status: 200 }, c.cancel);

export default r;
