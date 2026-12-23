import type { RouteModule } from "../utils/route";
import attendance from "./attendance/attendance.routes";
import auth from "./auth/auth.routes";
import companies from "./companies/companies.routes";
import dashboard from "./dashboard/dashboard.routes";
import { departments, designations } from "./departments/departments.routes";
import documents from "./documents/documents.routes";
import employees from "./employees/employees.routes";
import holidays from "./holidays/holidays.routes";
import leave from "./leave/leave.routes";
import payroll from "./payroll/payroll.routes";
import regularization from "./regularization/regularization.routes";
import salary from "./salary/salary.routes";
import settings from "./settings/settings.routes";
import subscriptions from "./subscriptions/subscriptions.routes";
import users from "./users/users.routes";
import wfh from "./wfh/wfh.routes";

export const modules: RouteModule[] = [
  auth,
  companies,
  subscriptions,
  users,
  departments,
  designations,
  employees,
  holidays,
  settings,
  attendance,
  leave,
  wfh,
  regularization,
  salary,
  payroll,
  documents,
  dashboard,
];
