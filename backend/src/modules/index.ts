import type { RouteModule } from "../utils/route";
import auth from "./auth/auth.routes";
import companies from "./companies/companies.routes";
import { departments, designations } from "./departments/departments.routes";
import employees from "./employees/employees.routes";
import holidays from "./holidays/holidays.routes";
import settings from "./settings/settings.routes";
import subscriptions from "./subscriptions/subscriptions.routes";
import users from "./users/users.routes";

export const modules: RouteModule[] = [auth, companies, subscriptions, users, departments, designations, employees, holidays, settings];
