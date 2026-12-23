import { Types } from "mongoose";
import type { z } from "zod";
import type { AuthUser } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { dayString, monthRange } from "../../utils/dates";
import { paginate } from "../../utils/pagination";
import { Attendance } from "../attendance/attendance.model";
import { Company } from "../companies/company.model";
import { employeeScope } from "../employees/employee.access";
import { Employee } from "../employees/employee.model";
import { workingDays } from "../holidays/calendar";
import { LeaveRequest } from "../leave/leave.model";
import { breakdown, round2, type ComponentLike } from "../salary/salary.calc";
import { SalaryTemplate } from "../salary/salary.model";
import { WfhRequest } from "../wfh/wfh.model";
import { Payslip } from "./payslip.model";
import type * as s from "./payroll.schema";

const EMP_POPULATE = {
  path: "employeeId",
  select: "code firstName lastName email departmentId designationId joinDate",
  populate: [
    { path: "departmentId", select: "name" },
    { path: "designationId", select: "name" },
  ],
};

/**
 * Loss-of-pay days: working days in the period (from the join date) with no
 * attendance, no approved WFH and no approved paid leave. Unpaid leave counts as LOP.
 */
async function lopDays(companyId: string, employeeId: Types.ObjectId, joinDate: Date, year: number, month: number) {
  const { start, end } = monthRange(year, month);
  const last = new Date(end.getTime() - 1);
  const from = joinDate > start ? joinDate : start;
  if (from > last) return { lop: 0, payableFraction: 0 };
  const [{ days }, records, leaves, wfh] = await Promise.all([
    workingDays(companyId, from, last),
    Attendance.find({ companyId, employeeId, date: { $gte: start, $lt: end } }, { date: 1 }).lean(),
    LeaveRequest.find({ companyId, employeeId, status: "APPROVED", startDate: { $lte: last }, endDate: { $gte: start } }).populate({ path: "leaveTypeId", select: "isPaid" }),
    WfhRequest.find({ companyId, employeeId, status: "APPROVED", startDate: { $lte: last }, endDate: { $gte: start } }).lean(),
  ]);
  const present = new Set(records.map((r) => dayString(r.date)));
  const covered = (list: { startDate: Date; endDate: Date }[], d: Date) => list.some((r) => r.startDate <= d && r.endDate >= d);
  const paidLeave = leaves.filter((l) => (l.leaveTypeId as unknown as { isPaid?: boolean })?.isPaid !== false);
  const lop = days.filter((d) => !present.has(dayString(d)) && !covered(wfh, d) && !covered(paidLeave, d)).length;
  const { days: allDays } = await workingDays(companyId, start, last);
  return { lop, payableFraction: allDays.length ? days.length / allDays.length : 0 };
}

export async function generate(user: AuthUser, body: z.output<typeof s.generateBody>) {
  const companyId = user.companyId as string;
  const { year, month } = body.month;
  const { start, end, daysInMonth } = monthRange(year, month);
  const last = new Date(end.getTime() - 1);
  const filter: Record<string, unknown> = { companyId, deletedAt: null, salaryTemplateId: { $ne: null }, joinDate: { $lte: last } };
  if (body.employeeIds?.length) filter._id = { $in: body.employeeIds };
  const employees = await Employee.find(filter);

  const { days: monthWorkingDays } = await workingDays(companyId, start, last);
  const results = { generated: 0, skipped: [] as { employeeId: string; reason: string }[] };
  for (const emp of employees) {
    const existing = await Payslip.findOne({ companyId, employeeId: emp._id, year, month });
    if (existing && (existing.status === "PAID" || !body.regenerate)) {
      results.skipped.push({ employeeId: String(emp._id), reason: existing.status === "PAID" ? "Already paid" : "Already generated" });
      continue;
    }
    const template = await SalaryTemplate.findOne({ _id: emp.salaryTemplateId, companyId }).populate("componentIds");
    if (!template) {
      results.skipped.push({ employeeId: String(emp._id), reason: "Salary template not found" });
      continue;
    }
    const b = breakdown(template.annualCtc, template.componentIds as unknown as ComponentLike[]);
    const { lop, payableFraction } = await lopDays(companyId, emp._id, emp.joinDate, year, month);
    // Pro-rate for mid-month joiners, then deduct LOP days at the per-working-day rate.
    const perDay = monthWorkingDays.length ? b.grossEarnings / monthWorkingDays.length : 0;
    const proRataDeduction = round2(b.grossEarnings * (1 - payableFraction));
    const lopDeduction = round2(perDay * lop + proRataDeduction);
    const netPay = Math.max(0, round2(b.grossEarnings - lopDeduction - b.totalDeductions + b.totalReimbursements));

    await Payslip.findOneAndUpdate(
      { companyId, employeeId: emp._id, year, month },
      {
        $set: {
          templateId: template._id,
          templateName: template.name,
          annualCtc: template.annualCtc,
          monthlyCtc: b.monthlyCtc,
          daysInMonth,
          lopDays: lop,
          earnings: b.earnings,
          deductions: b.deductions,
          benefits: b.benefits,
          reimbursements: b.reimbursements,
          grossEarnings: b.grossEarnings,
          totalDeductions: b.totalDeductions,
          totalReimbursements: b.totalReimbursements,
          lopDeduction,
          netPay,
          status: "GENERATED",
          updatedBy: user.id,
        },
        $setOnInsert: { createdBy: user.id },
      },
      { upsert: true, new: true },
    );
    results.generated += 1;
  }
  return { month: `${year}-${String(month).padStart(2, "0")}`, ...results };
}

export async function list(user: AuthUser, q: z.output<typeof s.listPayslipsQuery>) {
  const filter: Record<string, unknown> = { companyId: user.companyId, ...(await employeeScope(user, q.employeeId)) };
  if (q.month) Object.assign(filter, { year: q.month.year, month: q.month.month });
  else if (q.year) filter.year = q.year;
  if (q.status) filter.status = q.status;
  // Managers may not see salaries of their reports: restrict non-HR to their own payslips.
  if (user.role !== "HR") filter.employeeId = new Types.ObjectId(user.employeeId ?? undefined);
  return paginate(Payslip, filter, { ...q, populate: EMP_POPULATE });
}

export async function get(user: AuthUser, id: string) {
  const slip = await Payslip.findOne({ _id: id, companyId: user.companyId }).populate(EMP_POPULATE);
  if (!slip) throw AppError.notFound("Payslip");
  const empId = String((slip.employeeId as unknown as { _id: unknown })._id);
  if (user.role !== "HR" && empId !== user.employeeId) throw AppError.forbidden();
  const company = await Company.findById(user.companyId, { name: 1, address: 1, city: 1, country: 1, logoUrl: 1, email: 1, phone: 1 });
  return { ...slip.toJSON(), company };
}

export async function markPaid(user: AuthUser, body: z.output<typeof s.markPaidBody>) {
  const res = await Payslip.updateMany(
    { companyId: user.companyId, year: body.month.year, month: body.month.month, status: "GENERATED", ...(body.employeeIds?.length ? { employeeId: { $in: body.employeeIds } } : {}) },
    { $set: { status: "PAID", updatedBy: user.id } },
  );
  return { updated: res.modifiedCount };
}

/** Company payroll totals per month for a year (dashboards, charts). */
export async function summary(user: AuthUser, q: z.output<typeof s.summaryQuery>) {
  const rows = await Payslip.aggregate<{ _id: number; gross: number; net: number; deductions: number; count: number }>([
    { $match: { companyId: new Types.ObjectId(user.companyId as string), year: q.year } },
    {
      $group: {
        _id: "$month",
        gross: { $sum: "$grossEarnings" },
        net: { $sum: "$netPay" },
        deductions: { $sum: { $add: ["$totalDeductions", "$lopDeduction"] } },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);
  return Array.from({ length: 12 }, (_, i) => {
    const r = rows.find((x) => x._id === i + 1);
    return { month: i + 1, gross: round2(r?.gross ?? 0), net: round2(r?.net ?? 0), deductions: round2(r?.deductions ?? 0), payslips: r?.count ?? 0 };
  });
}
