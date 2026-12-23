import { defineRoutes } from "../../utils/route";
import { ADMIN_MANAGER, STAFF } from "../../utils/roles";
import { emptyBody, idParams } from "../../utils/validators";
import { decisionBody } from "../../utils/workflow";
import * as c from "./regularization.controller";
import * as s from "./regularization.schema";

const r = defineRoutes("/regularization", "Regularization");
r.post("/", { summary: "Request attendance regularization for a late or absent day", roles: STAFF, body: s.applyBody }, c.apply);
r.get("/", { summary: "List regularization requests (own, team or all)", roles: STAFF, query: s.listQuerySchema }, c.list);
r.get("/eligible", { summary: "Days in a month that can be regularized", roles: STAFF, query: s.monthQuery }, c.eligible);
r.get("/summary", { summary: "Monthly regularization allowance and usage", roles: STAFF, query: s.monthQuery }, c.summary);
r.post("/:id/approve", { summary: "Approve (direct manager or HR)", roles: ADMIN_MANAGER, params: idParams, body: decisionBody, status: 200 }, c.approve);
r.post("/:id/reject", { summary: "Reject (direct manager or HR)", roles: ADMIN_MANAGER, params: idParams, body: decisionBody, status: 200 }, c.reject);
r.post("/:id/cancel", { summary: "Cancel own pending request", roles: STAFF, params: idParams, body: emptyBody, status: 200 }, c.cancel);

export default r;
