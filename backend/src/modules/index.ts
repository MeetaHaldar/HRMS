import type { RouteModule } from "../utils/route";
import auth from "./auth/auth.routes";
import companies from "./companies/companies.routes";
import subscriptions from "./subscriptions/subscriptions.routes";
import users from "./users/users.routes";

export const modules: RouteModule[] = [auth, companies, subscriptions, users];
