/**
 * Seeds a realistic demo dataset.
 *
 *   npm run seed         creates it (does nothing if the demo company already exists)
 *   npm run seed:reset   deletes the two demo companies (acme, globex) and recreates them
 *
 * Only data that belongs to the demo companies is removed. Refuses to run in production.
 * Every demo account uses SEED_PASSWORD (default "DemoPass123").
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import mongoose from "mongoose";
import { env } from "../config/env";
import type { AuthUser } from "../middleware/auth";
import { addDays, dayString, eachDay, localNow } from "../utils/dates";
import { hashPassword } from "../utils/password";
import { Attendance } from "../modules/attendance/attendance.model";
import { Company } from "../modules/companies/company.model";
import { Department, Designation } from "../modules/departments/department.model";
import { DocumentFile, DocumentFolder } from "../modules/documents/document.model";
import { Employee } from "../modules/employees/employee.model";
import { Holiday } from "../modules/holidays/holiday.model";
import { LeaveBalance, LeaveRequest, LeaveType } from "../modules/leave/leave.model";
import { generate, markPaid } from "../modules/payroll/payroll.service";
import { RefreshToken, PasswordResetToken } from "../modules/auth/token.model";
import { RegularizationRequest } from "../modules/regularization/regularization.model";
import { SalaryComponent, SalaryTemplate } from "../modules/salary/salary.model";
import { CompanySettings } from "../modules/settings/settings.model";
import { getSettings } from "../modules/settings/settings.service";
import { CompanySubscription, SubscriptionPlan } from "../modules/subscriptions/subscription.model";
import { User } from "../modules/users/user.model";
import { WfhRequest } from "../modules/wfh/wfh.model";

const PASSWORD = process.env.SEED_PASSWORD || "DemoPass123";
const RESET = process.argv.includes("--reset");
const DEMO_SUBDOMAINS = ["acme", "globex"];
const IST_OFFSET_MIN = 330;

// ---- helpers -------------------------------------------------------------------------

/** Deterministic random numbers, so every run produces the same demo data. */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(20260101);

const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));
/** A wall-clock time in the company time zone (IST) on a calendar day. */
const at = (day: Date, hh: number, mm: number) => new Date(day.getTime() + (hh * 60 + mm - IST_OFFSET_MIN) * 60_000);

async function wipeDemoData() {
  const companies = await Company.find({ subdomain: { $in: DEMO_SUBDOMAINS } }, { _id: 1 }).lean();
  const ids = companies.map((c) => c._id);
  if (!ids.length) return;
  const users = await User.find({ companyId: { $in: ids } }, { _id: 1 }).lean();
  const userIds = users.map((u) => u._id);
  await RefreshToken.deleteMany({ userId: { $in: userIds } });
  await PasswordResetToken.deleteMany({ userId: { $in: userIds } });
  for (const model of Object.values(mongoose.models)) {
    if (model.schema.path("companyId")) await model.deleteMany({ companyId: { $in: ids } });
  }
  await Company.deleteMany({ _id: { $in: ids } });
  console.log(`Removed demo data of ${ids.length} compan${ids.length === 1 ? "y" : "ies"}.`);
}

async function main() {
  if (env.NODE_ENV === "production") throw new Error("Refusing to seed a production database");
  await mongoose.connect(env.MONGODB_URI);
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));

  if (await Company.exists({ subdomain: "acme" })) {
    if (!RESET) {
      console.log("Demo data already present (company 'acme'). Run `npm run seed:reset` to rebuild it.");
      return;
    }
    await wipeDemoData();
  } else if (RESET) await wipeDemoData();

  const passwordHash = await hashPassword(PASSWORD);
  const today = localNow("Asia/Kolkata").day;
  const year = today.getUTCFullYear();

  // ---- holidays and working-day maths ----------------------------------------------------
  const holidayDefs = (y: number): [string, number, number][] => [
    ["New Year's Day", 1, 1],
    ["Republic Day", 1, 26],
    ["Independence Day", 8, 15],
    ["Gandhi Jayanti", 10, 2],
    ["Christmas", 12, 25],
  ];
  const holidays = new Set<string>();
  for (const y of [year - 1, year, year + 1]) for (const [, m, d] of holidayDefs(y)) holidays.add(dayString(utc(y, m, d)));
  const isWorking = (d: Date) => d.getUTCDay() >= 1 && d.getUTCDay() <= 5 && !holidays.has(dayString(d));
  const workingBetween = (a: Date, b: Date) => [...eachDay(a, b)].filter(isWorking);
  /** n-th working day strictly after `from` (n = 1 is the next one). */
  const nthWorkingAfter = (n: number, from = today) => {
    let d = from;
    for (let left = n; left > 0; ) {
      d = addDays(d, 1);
      if (isWorking(d)) left--;
    }
    return d;
  };
  const firstWorkingOnOrAfter = (d: Date) => (isWorking(d) ? d : nthWorkingAfter(1, d));
  const monthStart = (offset: number) => utc(today.getUTCFullYear(), today.getUTCMonth() + 1 + offset, 1);
  const lastMonthStart = monthStart(-1);
  const lastMonthWorking = workingBetween(lastMonthStart, addDays(monthStart(0), -1));
  const L = lastMonthWorking;
  if (L.length < 18) throw new Error("Unexpectedly few working days last month");
  const historyStart = monthStart(-2);
  const birthday = (inDays: number, y: number) => {
    const d = addDays(today, inDays);
    return utc(y, d.getUTCMonth() + 1, d.getUTCDate());
  };

  // ---- platform: admin and plans ------------------------------------------------------------
  await User.updateOne(
    { email: "superadmin@hrms.local" },
    { $set: { name: "Platform Admin", passwordHash, role: "SUPER_ADMIN", companyId: null, isActive: true } },
    { upsert: true },
  );
  const planDefs = [
    { title: "Starter", description: "Up to 25 employees, monthly billing", maxEmployees: 25, price: 999, discountPercent: 0, duration: "MONTHLY" },
    { title: "Growth", description: "Up to 100 employees, billed yearly", maxEmployees: 100, price: 12000, discountPercent: 10, duration: "YEARLY" },
    { title: "Enterprise", description: "Up to 1,000 employees, billed yearly", maxEmployees: 1000, price: 60000, discountPercent: 15, duration: "YEARLY" },
  ];
  const plans: Record<string, any> = {};
  for (const p of planDefs) plans[p.title] = await SubscriptionPlan.findOneAndUpdate({ title: p.title }, { $setOnInsert: p }, { upsert: true, new: true });
  const finalPrice = (p: any) => Math.round(p.price * (1 - p.discountPercent / 100) * 100) / 100;

  // ======================================================================================
  // Company 1: Acme Corp (full demo)
  // ======================================================================================
  const acme = await Company.create({
    name: "Acme Corp",
    subdomain: "acme",
    email: "hello@acme.local",
    phone: "+91 20 5555 0100",
    address: "4th Floor, Orchid Tower, Baner Road",
    city: "Pune",
    state: "Maharashtra",
    country: "India",
    timezone: "Asia/Kolkata",
    maxEmployees: 100,
  });
  const companyId = acme._id;

  await CompanySubscription.create([
    { companyId, planId: plans.Starter._id, planTitle: "Starter", startDate: addDays(today, -500), endDate: addDays(today, -136), amount: 999, maxEmployees: 25, status: "ACTIVE" },
    { companyId, planId: plans.Growth._id, planTitle: "Growth", startDate: addDays(today, -135), endDate: addDays(today, 229), amount: finalPrice(plans.Growth), maxEmployees: 100 },
  ]);

  await getSettings(String(companyId));
  await CompanySettings.updateOne(
    { companyId },
    {
      $set: {
        workShift: { startTime: "09:00", endTime: "18:00", graceMinutes: 15, workingDays: [1, 2, 3, 4, 5] },
        wfh: { allowedDaysPerMonth: 4, carryForward: false },
        regularization: { allowedPerMonth: 3 },
        paySchedule: { frequency: "MONTHLY", payDay: "LAST_WORKING_DAY", firstPayMonth: 4, firstPayYear: 2024 },
        "tax.pan": "AAACA1234F",
        "tax.tan": "PNEA12345B",
        "tax.tdsCircleCode": "PNEW123456",
        "tax.deductorType": "NON_EMPLOYEE",
        "tax.deductorName": "Hana Rao",
        "tax.deductorFatherName": "Vikram Rao",
      },
    },
  );

  await Holiday.create(
    [year, year + 1].flatMap((y) =>
      holidayDefs(y).map(([name, m, d]) => ({ companyId, name, date: utc(y, m, d), endDate: utc(y, m, d), days: 1 })),
    ),
  );

  const [dEng, dPeople, dSales, dFinance, dDesign] = await Department.create([
    { companyId, name: "Engineering", code: "ENG", description: "Product development and QA" },
    { companyId, name: "People", code: "HR", description: "HR and workplace" },
    { companyId, name: "Sales", code: "SAL", description: "Revenue and customer success" },
    { companyId, name: "Finance", code: "FIN", description: "Accounts and payroll" },
    { companyId, name: "Design", code: "DSN", description: "Product design" },
  ]);
  const desig = async (name: string, code: string, dep: any) => (await Designation.create({ companyId, name, code, departmentId: dep._id }))._id;
  const gEM = await desig("Engineering Manager", "EM", dEng);
  const gSE = await desig("Software Engineer", "SE", dEng);
  const gSSE = await desig("Senior Software Engineer", "SSE", dEng);
  const gUI = await desig("UI Designer", "UID", dDesign);
  const gSM = await desig("Sales Manager", "SM", dSales);
  const gSX = await desig("Sales Executive", "SX", dSales);
  const gAC = await desig("Accountant", "ACC", dFinance);
  const gFA = await desig("Financial Analyst", "FA", dFinance);
  const gHM = await desig("HR Manager", "HRM", dPeople);
  const gHX = await desig("HR Executive", "HRX", dPeople);

  const types = await LeaveType.create([
    { companyId, name: "Casual leave", isPaid: true, daysPerYear: 12 },
    { companyId, name: "Sick leave", isPaid: true, daysPerYear: 8 },
    { companyId, name: "Earned leave", isPaid: true, daysPerYear: 15 },
    { companyId, name: "Unpaid leave", isPaid: false, daysPerYear: 0 },
  ]);
  const [casual, sick, earned] = types;

  // Salary setup
  const [basic, hra, conveyance, incentive, pf, profTax, meal] = await SalaryComponent.create([
    { companyId, kind: "EARNING", name: "Basic", code: "BASIC", calculationType: "PERCENT_OF_CTC", value: 50, isBasic: true },
    { companyId, kind: "EARNING", name: "House rent allowance", code: "HRA", nameInPayslip: "HRA", calculationType: "PERCENT_OF_BASIC", value: 40 },
    { companyId, kind: "EARNING", name: "Conveyance allowance", code: "CONV", calculationType: "FIXED", value: 1600 },
    { companyId, kind: "EARNING", name: "Sales incentive", code: "INCENT", calculationType: "PERCENT_OF_CTC", value: 10 },
    { companyId, kind: "DEDUCTION", name: "Provident fund", code: "PF", nameInPayslip: "PF (employee)", calculationType: "PERCENT_OF_BASIC", value: 12 },
    { companyId, kind: "DEDUCTION", name: "Professional tax", code: "PT", calculationType: "FIXED", value: 200 },
    { companyId, kind: "REIMBURSEMENT", name: "Meal vouchers", code: "MEAL", calculationType: "FIXED", value: 2200 },
  ]);
  const tpl = async (name: string, description: string, annualCtc: number, comps: any[]) =>
    (await SalaryTemplate.create({ companyId, name, description, annualCtc, componentIds: comps.map((c) => c._id) }))._id;
  const tEngineer = await tpl("Engineer", "Engineering, design", 900000, [basic, hra, conveyance, pf, profTax, meal]);
  const tSenior = await tpl("Senior", "Senior engineers and managers", 1500000, [basic, hra, conveyance, pf, profTax, meal]);
  const tSales = await tpl("Sales", "Sales team with incentive", 600000, [basic, hra, incentive, pf, profTax]);
  const tSupport = await tpl("Support", "Finance and HR", 480000, [basic, hra, pf, profTax]);

  // ---- employees ------------------------------------------------------------------------------
  type Row = { code: string; first: string; last: string; role: "HR" | "MANAGER" | "EMPLOYEE"; dept: any; desig: any; mgr?: string; tpl?: any; join: Date; dob: Date; gender: "MALE" | "FEMALE"; phone: string };
  const rows: Row[] = [
    { code: "ACM001", first: "Hana", last: "Rao", role: "HR", dept: dPeople, desig: gHM, tpl: tSenior, join: utc(2021, 6, 1), dob: birthday(9, 1990), gender: "FEMALE", phone: "+91 98200 10001" },
    { code: "ACM002", first: "Manoj", last: "Iyer", role: "MANAGER", dept: dEng, desig: gEM, mgr: "ACM001", tpl: tSenior, join: utc(2021, 3, 15), dob: birthday(120, 1986), gender: "MALE", phone: "+91 98200 10002" },
    { code: "ACM003", first: "Esha", last: "Kapoor", role: "EMPLOYEE", dept: dEng, desig: gSE, mgr: "ACM002", tpl: tEngineer, join: utc(2023, 7, 10), dob: birthday(2, 1996), gender: "FEMALE", phone: "+91 98200 10003" },
    { code: "ACM004", first: "Dev", last: "Shah", role: "EMPLOYEE", dept: dEng, desig: gSE, mgr: "ACM002", tpl: tEngineer, join: utc(2023, 11, 20), dob: birthday(17, 1998), gender: "MALE", phone: "+91 98200 10004" },
    { code: "ACM005", first: "Priya", last: "Nair", role: "EMPLOYEE", dept: dEng, desig: gSE, mgr: "ACM002", tpl: tEngineer, join: utc(2024, 2, 5), dob: birthday(200, 1994), gender: "FEMALE", phone: "+91 98200 10005" },
    { code: "ACM006", first: "Rohan", last: "Verma", role: "EMPLOYEE", dept: dEng, desig: gSSE, mgr: "ACM002", tpl: tSenior, join: utc(2022, 9, 12), dob: birthday(26, 1991), gender: "MALE", phone: "+91 98200 10006" },
    { code: "ACM007", first: "Ananya", last: "Gupta", role: "EMPLOYEE", dept: dDesign, desig: gUI, mgr: "ACM002", tpl: tEngineer, join: utc(2024, 5, 27), dob: birthday(60, 1999), gender: "FEMALE", phone: "+91 98200 10007" },
    { code: "ACM008", first: "Sneha", last: "Menon", role: "MANAGER", dept: dSales, desig: gSM, mgr: "ACM001", tpl: tSenior, join: utc(2022, 1, 17), dob: birthday(90, 1988), gender: "FEMALE", phone: "+91 98200 10008" },
    { code: "ACM009", first: "Arun", last: "Joshi", role: "EMPLOYEE", dept: dSales, desig: gSX, mgr: "ACM008", tpl: tSales, join: utc(2023, 3, 6), dob: birthday(14, 1995), gender: "MALE", phone: "+91 98200 10009" },
    { code: "ACM010", first: "Kavya", last: "Reddy", role: "EMPLOYEE", dept: dSales, desig: gSX, mgr: "ACM008", tpl: tSales, join: utc(2024, 8, 19), dob: birthday(150, 1997), gender: "FEMALE", phone: "+91 98200 10010" },
    { code: "ACM011", first: "Vikram", last: "Singh", role: "EMPLOYEE", dept: dFinance, desig: gAC, mgr: "ACM001", tpl: tSupport, join: utc(2022, 4, 11), dob: birthday(240, 1989), gender: "MALE", phone: "+91 98200 10011" },
    { code: "ACM012", first: "Neha", last: "Bansal", role: "EMPLOYEE", dept: dFinance, desig: gFA, mgr: "ACM001", tpl: tSupport, join: utc(2024, 10, 14), dob: birthday(5, 1996), gender: "FEMALE", phone: "+91 98200 10012" },
    { code: "ACM013", first: "Imran", last: "Khan", role: "EMPLOYEE", dept: dPeople, desig: gHX, mgr: "ACM001", tpl: tSupport, join: utc(2023, 1, 23), dob: birthday(300, 1993), gender: "MALE", phone: "+91 98200 10013" },
    // Joined recently and not on a salary template yet: shows the "no template" warning in payroll.
    { code: "ACM014", first: "Tara", last: "Das", role: "EMPLOYEE", dept: dEng, desig: gSE, mgr: "ACM002", join: addDays(today, -10), dob: birthday(330, 2000), gender: "FEMALE", phone: "+91 98200 10014" },
  ];

  const emp: Record<string, any> = {};
  for (const r of rows) {
    emp[r.code] = await Employee.create({
      companyId,
      code: r.code,
      firstName: r.first,
      lastName: r.last,
      email: `${r.first.toLowerCase()}@acme.local`,
      phone: r.phone,
      gender: r.gender,
      dateOfBirth: r.dob,
      joinDate: r.join,
      address: `${10 + rows.indexOf(r)}, Lake View Residency, Pune`,
      departmentId: r.dept._id,
      designationId: r.desig,
      managerId: r.mgr ? emp[r.mgr]._id : null,
      salaryTemplateId: r.tpl ?? null,
    });
  }
  for (const r of rows) {
    const user = await User.create({
      companyId,
      name: `${r.first} ${r.last}`,
      email: `${r.first.toLowerCase()}@acme.local`,
      passwordHash,
      role: r.role,
      employeeId: emp[r.code]._id,
    });
    emp[r.code].userId = user._id;
    await emp[r.code].save();
  }
  const userOf = (code: string) => emp[code].userId;
  const deciderFor = (code: string) => userOf(rows.find((r) => r.code === code)?.mgr ?? "ACM001");

  // ---- requests (before attendance, so approved leave and WFH days are skipped) ------------------
  const covered = new Map<string, Set<string>>(); // employee code -> days with approved leave or WFH
  const markCovered = (code: string, a: Date, b: Date) => {
    const set = covered.get(code) ?? new Set<string>();
    for (const d of workingBetween(a, b)) set.add(dayString(d));
    covered.set(code, set);
  };

  const balanceYears = new Set<number>([year, lastMonthStart.getUTCFullYear(), historyStart.getUTCFullYear()]);
  for (const code of Object.keys(emp)) {
    for (const y of balanceYears) {
      for (const t of [casual, sick, earned]) {
        await LeaveBalance.updateOne(
          { companyId, employeeId: emp[code]._id, leaveTypeId: t._id, year: y },
          { $setOnInsert: { allocated: t.daysPerYear }, $inc: { used: 0, pending: 0 } },
          { upsert: true },
        );
      }
    }
  }

  async function leave(code: string, type: any, a: Date, b: Date, status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED", reason: string, note?: string) {
    const days = workingBetween(a, b).length;
    const decided = status === "APPROVED" || status === "REJECTED";
    await LeaveRequest.create({
      companyId,
      employeeId: emp[code]._id,
      leaveTypeId: type._id,
      startDate: a,
      endDate: b,
      days,
      reason,
      status,
      decidedBy: decided ? deciderFor(code) : null,
      decidedAt: decided ? addDays(a, -3) : null,
      decisionNote: note ?? null,
      createdAt: addDays(a, -7),
    });
    if (status === "APPROVED") markCovered(code, a, b);
    if (type.daysPerYear > 0 && (status === "APPROVED" || status === "PENDING")) {
      await LeaveBalance.updateOne(
        { companyId, employeeId: emp[code]._id, leaveTypeId: type._id, year: a.getUTCFullYear() },
        { $inc: status === "APPROVED" ? { used: days } : { pending: days } },
      );
    }
  }
  async function wfh(code: string, a: Date, b: Date, status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED", reason: string, note?: string) {
    const decided = status === "APPROVED" || status === "REJECTED";
    await WfhRequest.create({
      companyId,
      employeeId: emp[code]._id,
      startDate: a,
      endDate: b,
      days: workingBetween(a, b).length,
      reason,
      status,
      decidedBy: decided ? deciderFor(code) : null,
      decidedAt: decided ? addDays(a, -2) : null,
      decisionNote: note ?? null,
    });
    if (status === "APPROVED") markCovered(code, a, b);
  }

  // Esha (employee demo account): history plus upcoming requests in every state.
  await leave("ACM003", casual, L[15], L[16], "APPROVED", "Cousin's wedding", "Enjoy!");
  await leave("ACM003", sick, L[14], L[14], "APPROVED", "Fever");
  await leave("ACM003", casual, nthWorkingAfter(8), nthWorkingAfter(9), "PENDING", "Family trip to Goa");
  await leave("ACM003", earned, nthWorkingAfter(15), nthWorkingAfter(15), "APPROVED", "Passport appointment");
  await leave("ACM003", casual, nthWorkingAfter(12), nthWorkingAfter(12), "REJECTED", "Personal errand", "Release week, please pick another day");
  await leave("ACM003", casual, nthWorkingAfter(20), nthWorkingAfter(20), "CANCELLED", "Plans changed");
  await wfh("ACM003", L[10], L[10], "APPROVED", "Internet installation at home");
  await wfh("ACM003", nthWorkingAfter(3), nthWorkingAfter(3), "PENDING", "Plumber visit");
  // The team's queue (shows up for Manoj and Hana).
  await leave("ACM004", casual, nthWorkingAfter(5), nthWorkingAfter(6), "PENDING", "Moving to a new flat");
  await leave("ACM006", sick, nthWorkingAfter(2), nthWorkingAfter(2), "PENDING", "Dental surgery");
  await leave("ACM002", earned, nthWorkingAfter(25), nthWorkingAfter(29), "PENDING", "Family vacation");
  await leave("ACM009", casual, nthWorkingAfter(4), nthWorkingAfter(4), "PENDING", "Bank work");
  await leave("ACM012", sick, L[5], L[6], "APPROVED", "Viral infection");
  // On leave and on WFH today (when today is a working day).
  const todayOrNext = firstWorkingOnOrAfter(today);
  await leave("ACM005", casual, todayOrNext, nthWorkingAfter(1, todayOrNext), "APPROVED", "Sister's engagement");
  await wfh("ACM004", todayOrNext, todayOrNext, "APPROVED", "Waiting for a courier");
  await wfh("ACM007", nthWorkingAfter(6), nthWorkingAfter(7), "PENDING", "Design sprint from home");
  await wfh("ACM010", L[7], L[7], "REJECTED", "Focus day", "Client demo in office that day");
  await wfh("ACM013", L[3], L[3], "APPROVED", "Home internet repair");

  // Regularization: forced attendance exceptions for Esha and Dev.
  const forced = new Map<string, { absent: Set<string>; late: Set<string>; regularized: Set<string> }>();
  const force = (code: string) => forced.get(code) ?? (forced.set(code, { absent: new Set(), late: new Set(), regularized: new Set() }), forced.get(code)!);
  [L[1], L[8]].forEach((d) => force("ACM003").absent.add(dayString(d)));
  [L[3], L[12]].forEach((d) => force("ACM003").late.add(dayString(d)));
  force("ACM003").regularized.add(dayString(L[12]));
  force("ACM004").late.add(dayString(L[5]));
  await RegularizationRequest.create([
    { companyId, employeeId: emp.ACM003._id, date: L[12], reason: "Metro was stuck, reached office at 9:40", status: "APPROVED", decidedBy: userOf("ACM002"), decidedAt: addDays(L[12], 1), decisionNote: "Approved", createdAt: addDays(L[12], 1) },
    { companyId, employeeId: emp.ACM003._id, date: L[1], reason: "Forgot to check in, was at office all day", status: "PENDING" },
    { companyId, employeeId: emp.ACM004._id, date: L[5], reason: "Biometric reader was down", status: "PENDING" },
  ]);

  // ---- attendance history ----------------------------------------------------------------------------
  const nowMs = Date.now();
  const attendance: any[] = [];
  for (const r of rows) {
    const code = r.code;
    const cov = covered.get(code) ?? new Set<string>();
    const f = forced.get(code);
    for (const day of workingBetween(historyStart, today)) {
      const key = dayString(day);
      if (day < r.join || cov.has(key)) continue;
      const isToday = key === dayString(today);
      let status: "PRESENT" | "LATE" = "PRESENT";
      let inH = 9, inM = Math.floor(rand() * 14); // on time: 9:00 to 9:13 (grace is 15 minutes)
      if (f?.absent.has(key) || f?.regularized.has(key)) continue; // regularized days are added below
      if (f?.late.has(key)) {
        status = "LATE";
        inM = 20 + Math.floor(rand() * 40);
      } else if (!f && rand() < 0.12) {
        status = "LATE";
        inM = 20 + Math.floor(rand() * 40);
      } else if (!f && rand() < 0.04) continue; // unexplained absence
      if (isToday) {
        // Keep the demo logins free to check in themselves; others are in by now if the day has started.
        if (["ACM001", "ACM002", "ACM003"].includes(code)) continue;
        if (at(day, inH, inM).getTime() > nowMs) continue;
      }
      const checkIn = at(day, inH, inM);
      const out = at(day, 18, Math.floor(rand() * 45));
      attendance.push({
        companyId,
        employeeId: emp[code]._id,
        date: day,
        checkIn,
        checkOut: isToday ? null : out,
        status,
        workMinutes: isToday ? 0 : Math.round((out.getTime() - checkIn.getTime()) / 60_000),
        regularized: false,
      });
    }
    // Regularized days keep their original late check-in but count as present.
    for (const key of f?.regularized ?? []) {
      const day = new Date(`${key}T00:00:00.000Z`);
      const checkIn = at(day, 9, 40);
      const out = at(day, 18, 10);
      attendance.push({ companyId, employeeId: emp[code]._id, date: day, checkIn, checkOut: out, status: "PRESENT", workMinutes: Math.round((out.getTime() - checkIn.getTime()) / 60_000), regularized: true });
    }
  }
  await Attendance.insertMany(attendance);

  // ---- payroll: two completed months ---------------------------------------------------------------------
  const hrUser: AuthUser = { id: String(userOf("ACM001")), role: "HR", companyId: String(companyId), employeeId: String(emp.ACM001._id) };
  const monthOf = (d: Date) => ({ year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 });
  const m2 = monthOf(historyStart);
  const m1 = monthOf(lastMonthStart);
  const g2 = await generate(hrUser, { month: m2, regenerate: true });
  await markPaid(hrUser, { month: m2 });
  const g1 = await generate(hrUser, { month: m1, regenerate: true });

  // ---- documents ---------------------------------------------------------------------------------------------
  const [policies, forms, onboarding] = await DocumentFolder.create([
    { companyId, name: "Company policies", description: "Policies every employee should read", scope: "ORG" },
    { companyId, name: "HR forms", description: "Request forms and declarations", scope: "ORG" },
    { companyId, name: "Onboarding", description: "Welcome kit for new joiners", scope: "ORG" },
  ]);
  const eshaFolder = await DocumentFolder.create({ companyId, name: "Esha Kapoor: personal documents", scope: "EMPLOYEE", employeeId: emp.ACM003._id });
  const manojFolder = await DocumentFolder.create({ companyId, name: "Manoj Iyer: personal documents", scope: "EMPLOYEE", employeeId: emp.ACM002._id });
  const file = (folder: any, name: string, mimeType: string, sizeBytes: number, employeeId?: any, extra: Record<string, unknown> = {}) => ({
    companyId,
    folderId: folder._id,
    employeeId: employeeId ?? null,
    name,
    url: `https://files.example.com/acme/${name.toLowerCase().replace(/[^a-z0-9.]+/g, "-")}`,
    mimeType,
    sizeBytes,
    ...extra,
  });
  await DocumentFile.create([
    file(policies, "Employee handbook 2026.pdf", "application/pdf", 482113),
    file(policies, "Leave policy.pdf", "application/pdf", 128944),
    file(policies, "Code of conduct.pdf", "application/pdf", 98211),
    file(policies, "Work from home policy.pdf", "application/pdf", 76402),
    file(forms, "Reimbursement claim form.xlsx", "application/vnd.ms-excel", 20480),
    file(forms, "Tax declaration form.pdf", "application/pdf", 154112),
    file(forms, "Old expense form.xlsx", "application/vnd.ms-excel", 18010, null, { deletedAt: addDays(new Date(), -3) }),
    file(onboarding, "Welcome kit.pdf", "application/pdf", 903412),
    file(onboarding, "IT setup guide.pdf", "application/pdf", 245120),
    file(eshaFolder, "Offer letter.pdf", "application/pdf", 88210, emp.ACM003._id),
    file(eshaFolder, "PAN card.png", "image/png", 204800, emp.ACM003._id),
    file(manojFolder, "Appointment letter.pdf", "application/pdf", 91234, emp.ACM002._id),
  ]);

  // ======================================================================================
  // Company 2: Globex (shows the platform view and tenant separation)
  // ======================================================================================
  const globex = await Company.create({ name: "Globex Industries", subdomain: "globex", email: "contact@globex.local", city: "Bengaluru", state: "Karnataka", country: "India", timezone: "Asia/Kolkata", maxEmployees: 25 });
  await CompanySubscription.create({ companyId: globex._id, planId: plans.Starter._id, planTitle: "Starter", startDate: addDays(today, -10), endDate: addDays(today, 20), amount: 999, maxEmployees: 25 });
  await getSettings(String(globex._id));
  const gDept = await Department.create({ companyId: globex._id, name: "Operations", code: "OPS" });
  await LeaveType.create({ companyId: globex._id, name: "Casual leave", isPaid: true, daysPerYear: 10 });
  const gEmps = await Employee.create(
    [
      ["GLX001", "Gina", "Lopez", "gina"],
      ["GLX002", "Omar", "Haddad", "omar"],
      ["GLX003", "Lena", "Fischer", "lena"],
    ].map(([code, first, last, handle]) => ({
      companyId: globex._id,
      code,
      firstName: first,
      lastName: last,
      email: `${handle}@globex.local`,
      joinDate: utc(2024, 1, 8),
      departmentId: gDept._id,
    })),
  );
  const gUsers = await User.create(
    gEmps.map((e, i) => ({ companyId: globex._id, name: `${e.firstName} ${e.lastName ?? ""}`.trim(), email: e.email, passwordHash, role: i === 0 ? "HR" : "EMPLOYEE", employeeId: e._id })),
  );
  for (let i = 0; i < gEmps.length; i++) await Employee.updateOne({ _id: gEmps[i]._id }, { userId: gUsers[i]._id });

  // ---- summary ---------------------------------------------------------------------------------------------------
  const counts = {
    employees: await Employee.countDocuments({ companyId }),
    attendance: attendance.length,
    leave: await LeaveRequest.countDocuments({ companyId }),
    wfh: await WfhRequest.countDocuments({ companyId }),
    regularization: await RegularizationRequest.countDocuments({ companyId }),
  };
  console.log(`Seeded Acme Corp: ${counts.employees} employees, ${counts.attendance} attendance records, ${counts.leave} leave, ${counts.wfh} WFH and ${counts.regularization} regularization requests.`);
  console.log(`Payroll: ${g2.generated} payslips (paid) for ${g2.month}, ${g1.generated} for ${g1.month}.`);
  console.log("Also seeded Globex Industries (3 employees) for the platform view.");
  console.log(`\nDemo accounts (password: ${PASSWORD}):`);
  console.log("  superadmin@hrms.local  Platform admin");
  console.log("  hana@acme.local        HR admin (Acme)");
  console.log("  manoj@acme.local       Manager, Engineering (Acme)");
  console.log("  sneha@acme.local       Manager, Sales (Acme)");
  console.log("  esha@acme.local        Employee (Acme)");
  console.log("  gina@globex.local      HR admin (Globex)");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
