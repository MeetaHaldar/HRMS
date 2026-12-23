import { defineRoutes } from "../../utils/route";
import type { Role } from "../../utils/roles";
import { idParams } from "../../utils/validators";
import * as c from "./users.controller";
import * as s from "./users.schema";

const r = defineRoutes("/users", "Users");
// HR manages accounts in their company; SUPER_ADMIN manages any account.
const MANAGERS: Role[] = ["SUPER_ADMIN", "HR"];

r.get("/", { summary: "List user accounts", roles: MANAGERS, tenant: false, query: s.listUsersQuery }, c.list);
r.post("/", { summary: "Create a user account", roles: MANAGERS, tenant: false, body: s.createUserBody }, c.create);
r.get("/:id", { summary: "Get a user account", roles: MANAGERS, tenant: false, params: idParams }, c.get);
r.patch("/:id", { summary: "Update role, name or status", roles: MANAGERS, tenant: false, params: idParams, body: s.updateUserBody }, c.update);

export default r;
