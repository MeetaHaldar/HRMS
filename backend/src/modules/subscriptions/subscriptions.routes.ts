import { defineRoutes } from "../../utils/route";
import { ADMIN, ALL, PLATFORM } from "../../utils/roles";
import { emptyBody, idParams } from "../../utils/validators";
import * as c from "./subscriptions.controller";
import * as s from "./subscriptions.schema";

const r = defineRoutes("/subscriptions", "Subscriptions");

r.get("/plans", { summary: "List subscription plans", roles: ALL, tenant: false, query: s.listPlansQuery }, c.listPlans);
r.post("/plans", { summary: "Create a plan", roles: PLATFORM, body: s.createPlanBody }, c.createPlan);
r.patch("/plans/:id", { summary: "Update a plan", roles: PLATFORM, params: idParams, body: s.updatePlanBody }, c.updatePlan);
r.delete("/plans/:id", { summary: "Delete (or retire, if sold) a plan", roles: PLATFORM, params: idParams }, c.deletePlan);
r.get("/me", { summary: "Own company's subscription history", roles: ADMIN, query: s.historyQuery }, c.mine);
r.get("/", { summary: "List company subscriptions", roles: PLATFORM, query: s.listSubscriptionsQuery }, c.list);
r.post("/", { summary: "Subscribe a company to a plan", roles: PLATFORM, body: s.assignBody }, c.assign);
r.post("/:id/cancel", { summary: "Cancel a subscription", roles: PLATFORM, params: idParams, body: emptyBody, status: 200 }, c.cancel);

export default r;
