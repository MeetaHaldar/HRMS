/**
 * Seeds demo data: a platform admin, one company with HR, a manager and employees,
 * departments, leave types, holidays, salary setup and a plan.
 * Usage: npm run seed  (reads .env; refuses to run with NODE_ENV=production)
 */
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { env } from "../config/env";
import { addDays, toDay } from "../utils/dates";
import { hashPassword } from "../utils/password";
import { Company } from "../modules/companies/company.model";
import { Department, Designation } from "../modules/departments/department.model";
import { Employee } from "../modules/employees/employee.model";
import { Holiday } from "../modules/holidays/holiday.model";
import { LeaveType } from "../modules/leave/leave.model";
import { SalaryComponent, SalaryTemplate } from "../modules/salary/salary.model";
import { getSettings } from "../modules/settings/settings.service";
import { CompanySubscription, SubscriptionPlan } from "../modules/subscriptions/subscription.model";
import { User } from "../modules/users/user.model";

async function main() {
  if (env.NODE_ENV === "production") throw new Error("Refusing to seed a production database");
  await mongoose.connect(env.MONGODB_URI);
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));

  if (await Company.exists({ subdomain: "acme" })) {
    console.log("Seed data already present (company 'acme'). Nothing to do.");
    return;
  }
  const password = process.env.SEED_PASSWORD || randomBytes(9).toString("base64url") + "1a";
  const passwordHash = await hashPassword(password);

  await User.updateOne(
    { email: "superadmin@hrms.local" },
    { $setOnInsert: { name: "Platform Admin", email: "superadmin@hrms.local", passwordHash, role: "SUPER_ADMIN", companyId: null } },
    { upsert: true },
  );

  const plan = await SubscriptionPlan.findOneAndUpdate(
    { title: "Growth" },
    { $setOnInsert: { title: "Growth", description: "Up to 100 employees", maxEmployees: 100, price: 12000, discountPercent: 10, duration: "YEARLY" } },
    { upsert: true, new: true },
  );

  const company = await Company.create({
    name: "Acme Corp",
    subdomain: "acme",
    email: "hello@acme.local",
    city: "Pune",
    country: "IN",
    timezone: "Asia/Kolkata",
    maxEmployees: 100,
  });
  const companyId = company._id;
  const start = toDay(new Date());
  await CompanySubscription.create({
    companyId,
    planId: plan._id,
    planTitle: plan.title,
    startDate: start,
    endDate: addDays(start, 364),
    amount: 10800,
    maxEmployees: plan.maxEmployees,
  });
  await getSettings(String(companyId));

  const [eng, people] = await Department.create([
    { companyId, name: "Engineering", code: "ENG" },
    { companyId, name: "People", code: "HR" },
  ]);
  const [lead, dev, hrExec] = await Designation.create([
    { companyId, name: "Engineering Manager", code: "EM", departmentId: eng._id },
    { companyId, name: "Software Engineer", code: "SE", departmentId: eng._id },
    { companyId, name: "HR Executive", code: "HRE", departmentId: people._id },
  ]);

  await LeaveType.create([
    { companyId, name: "Casual leave", daysPerYear: 12 },
    { companyId, name: "Sick leave", daysPerYear: 8 },
    { companyId, name: "Unpaid leave", isPaid: false, daysPerYear: 0 },
  ]);
  const year = new Date().getUTCFullYear();
  await Holiday.create(
    [
      ["Republic Day", `${year}-01-26`],
      ["Independence Day", `${year}-08-15`],
      ["Gandhi Jayanti", `${year}-10-02`],
      ["Christmas", `${year}-12-25`],
    ].map(([name, d]) => ({ companyId, name, date: new Date(`${d}T00:00:00Z`), endDate: new Date(`${d}T00:00:00Z`), days: 1 })),
  );

  const [basic, hra, pf] = await SalaryComponent.create([
    { companyId, kind: "EARNING", name: "Basic", code: "BASIC", calculationType: "PERCENT_OF_CTC", value: 50, isBasic: true },
    { companyId, kind: "EARNING", name: "House rent allowance", code: "HRA", calculationType: "PERCENT_OF_BASIC", value: 40 },
    { companyId, kind: "DEDUCTION", name: "Provident fund", code: "PF", calculationType: "PERCENT_OF_BASIC", value: 12 },
  ]);
  const template = await SalaryTemplate.create({ companyId, name: "Standard", annualCtc: 900000, componentIds: [basic._id, hra._id, pf._id] });

  const mkEmployee = (code: string, firstName: string, lastName: string, extra: Record<string, unknown>) =>
    Employee.create({
      companyId,
      code,
      firstName,
      lastName,
      email: `${firstName.toLowerCase()}@acme.local`,
      joinDate: new Date("2024-04-01"),
      salaryTemplateId: template._id,
      ...extra,
    });

  const hrEmp = await mkEmployee("ACM001", "Hana", "Rao", { departmentId: people._id, designationId: hrExec._id, dateOfBirth: new Date("1990-02-14") });
  const mgr = await mkEmployee("ACM002", "Manoj", "Iyer", { departmentId: eng._id, designationId: lead._id, dateOfBirth: new Date("1986-07-09") });
  const staff = await Promise.all(
    [
      ["ACM003", "Esha", "Kapoor", "1996-03-21"],
      ["ACM004", "Dev", "Shah", "1998-11-02"],
      ["ACM005", "Priya", "Nair", "1994-09-30"],
    ].map(([code, f, l, dob]) => mkEmployee(code, f, l, { departmentId: eng._id, designationId: dev._id, managerId: mgr._id, dateOfBirth: new Date(dob) })),
  );

  const accounts: [typeof hrEmp, "HR" | "MANAGER" | "EMPLOYEE"][] = [[hrEmp, "HR"], [mgr, "MANAGER"], [staff[0], "EMPLOYEE"]];
  for (const [emp, role] of accounts) {
    const u = await User.create({ companyId, name: `${emp.firstName} ${emp.lastName}`, email: emp.email, passwordHash, role, employeeId: emp._id });
    emp.userId = u._id;
    await emp.save();
  }

  console.log("Seed complete. Accounts (same password for all):");
  for (const email of ["superadmin@hrms.local", hrEmp.email, mgr.email, staff[0].email]) console.log(`  ${email}`);
  console.log(`  password: ${password}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
