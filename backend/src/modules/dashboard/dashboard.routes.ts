import { defineRoutes } from "../../utils/route";
import { ADMIN_MANAGER, PLATFORM, STAFF } from "../../utils/roles";
import * as c from "./dashboard.controller";

const r = defineRoutes("/dashboard", "Dashboard");
r.get("/stats", { summary: "Headcount, attendance today, pending requests, birthdays (HR: company, manager: team)", roles: ADMIN_MANAGER }, c.stats);
r.get("/me", { summary: "Personal dashboard", roles: STAFF }, c.me);
r.get("/platform", { summary: "Platform-wide stats", roles: PLATFORM }, c.platform);

export default r;
