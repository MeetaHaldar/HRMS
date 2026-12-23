import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../app";
import { signAccessToken, type AuthUser } from "../middleware/auth";
import { hashPassword } from "../utils/password";
import type { Role } from "../utils/roles";
import { Company } from "../modules/companies/company.model";
import { Employee } from "../modules/employees/employee.model";
import { User } from "../modules/users/user.model";

export const app = createApp();
export const api = () => request(app);
export const PASSWORD = "Passw0rd!";

/** Each test file gets its own database, created before and dropped after the suite. */
export function useTestDb(name: string) {
  beforeAll(async () => {
    await mongoose.connect(process.env.MONGODB_URI as string, { dbName: `hrms_test_${name}` });
    await mongoose.connection.dropDatabase();
    await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  });
  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
}

const tokenFor = (u: { _id: unknown; role: string; companyId?: unknown; employeeId?: unknown }) =>
  signAccessToken({
    id: String(u._id),
    role: u.role as Role,
    companyId: u.companyId ? String(u.companyId) : null,
    employeeId: u.employeeId ? String(u.employeeId) : null,
  } satisfies AuthUser);

let seq = 0;

export async function createUser(opts: { role: Role; companyId?: unknown; employeeId?: unknown; email?: string; name?: string }) {
  seq += 1;
  const user = await User.create({
    name: opts.name ?? `${opts.role} ${seq}`,
    email: opts.email ?? `${opts.role.toLowerCase()}${seq}@test.local`,
    passwordHash: await hashPassword(PASSWORD),
    role: opts.role,
    companyId: opts.companyId ?? null,
    employeeId: opts.employeeId ?? null,
  });
  return { user, token: tokenFor(user) };
}

export async function createEmployee(companyId: unknown, extra: Record<string, unknown> = {}) {
  seq += 1;
  return Employee.create({
    companyId,
    code: `E${seq}`,
    firstName: `First${seq}`,
    lastName: `Last${seq}`,
    email: `emp${seq}@test.local`,
    joinDate: new Date("2024-01-01"),
    ...extra,
  });
}

/** A company with an HR admin, a manager and an employee who reports to the manager. */
export async function createTenant(label = "Acme") {
  seq += 1;
  const company = await Company.create({ name: `${label} ${seq}`, subdomain: `${label.toLowerCase()}${seq}`, email: `admin${seq}@test.local` });
  const hr = await createUser({ role: "HR", companyId: company._id });

  const managerEmp = await createEmployee(company._id, { dateOfBirth: new Date("1990-06-15") });
  const manager = await createUser({ role: "MANAGER", companyId: company._id, employeeId: managerEmp._id, email: managerEmp.email });
  managerEmp.userId = manager.user._id;
  await managerEmp.save();

  const emp = await createEmployee(company._id, { managerId: managerEmp._id });
  const employee = await createUser({ role: "EMPLOYEE", companyId: company._id, employeeId: emp._id, email: emp.email });
  emp.userId = employee.user._id;
  await emp.save();

  return {
    company,
    companyId: String(company._id),
    hr,
    manager: { ...manager, employee: managerEmp },
    employee: { ...employee, employee: emp },
  };
}

export async function createSuperAdmin() {
  return createUser({ role: "SUPER_ADMIN" });
}

export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
