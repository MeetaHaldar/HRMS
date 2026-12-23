import { Types } from "mongoose";
import type { AuthUser } from "../../middleware/auth";
import { addDays, dayString } from "../../utils/dates";
import { today } from "../attendance/attendance.service";
import { Attendance } from "../attendance/attendance.model";
import { Company } from "../companies/company.model";
import { visibleEmployeeIds } from "../employees/employee.access";
import { Employee } from "../employees/employee.model";
import { Holiday } from "../holidays/holiday.model";
import { LeaveRequest } from "../leave/leave.model";
import { Payslip } from "../payroll/payslip.model";
import { RegularizationRequest } from "../regularization/regularization.model";
import { CompanySubscription } from "../subscriptions/subscription.model";
import { User } from "../users/user.model";
import { WfhRequest } from "../wfh/wfh.model";

/** Days until the next occurrence of month/day on or after `from` (0 = today). */
function daysUntilAnniversary(dob: Date, from: Date) {
  let next = new Date(Date.UTC(from.getUTCFullYear(), dob.getUTCMonth(), dob.getUTCDate()));
  // 29 Feb birthdays fall on 1 Mar in non-leap years (Date.UTC rolls over).
  if (next < from) next = new Date(Date.UTC(from.getUTCFullYear() + 1, dob.getUTCMonth(), dob.getUTCDate()));
  return { next, days: Math.round((next.getTime() - from.getTime()) / 86_400_000) };
}

export async function companyStats(user: AuthUser) {
  const companyId = user.companyId as string;
  const cid = new Types.ObjectId(companyId);
  const visible = await visibleEmployeeIds(user);
  const scope = visible ? { _id: { $in: visible } } : {};
  const empScope = visible ? { employeeId: { $in: visible } } : {};
  const { day } = await today(companyId);
  const in30 = addDays(day, 30);

  const [employees, byDepartment, attendanceToday, onLeave, wfh, pendingLeaves, pendingWfh, pendingReg, holidays, newJoiners, lastPayroll] =
    await Promise.all([
      Employee.find({ companyId, deletedAt: null, status: "ACTIVE", ...scope }, "code firstName lastName photoUrl dateOfBirth joinDate departmentId").lean(),
      Employee.aggregate<{ _id: unknown; count: number; name?: string }>([
        { $match: { companyId: cid, deletedAt: null, status: "ACTIVE", ...scope } },
        { $group: { _id: "$departmentId", count: { $sum: 1 } } },
        { $lookup: { from: "departments", localField: "_id", foreignField: "_id", as: "d" } },
        { $project: { count: 1, name: { $ifNull: [{ $arrayElemAt: ["$d.name", 0] }, "Unassigned"] } } },
        { $sort: { count: -1 } },
      ]),
      Attendance.aggregate<{ _id: string; n: number }>([
        { $match: { companyId: cid, date: day, ...empScope } },
        { $group: { _id: "$status", n: { $sum: 1 } } },
      ]),
      LeaveRequest.countDocuments({ companyId, status: "APPROVED", startDate: { $lte: day }, endDate: { $gte: day }, ...empScope }),
      WfhRequest.countDocuments({ companyId, status: "APPROVED", startDate: { $lte: day }, endDate: { $gte: day }, ...empScope }),
      LeaveRequest.find({ companyId, status: "PENDING", ...empScope })
        .sort({ createdAt: 1 })
        .limit(5)
        .populate([{ path: "employeeId", select: "code firstName lastName photoUrl" }, { path: "leaveTypeId", select: "name" }]),
      WfhRequest.countDocuments({ companyId, status: "PENDING", ...empScope }),
      RegularizationRequest.countDocuments({ companyId, status: "PENDING", ...empScope }),
      Holiday.find({ companyId, endDate: { $gte: day } }).sort({ date: 1 }).limit(5),
      Employee.countDocuments({ companyId, deletedAt: null, joinDate: { $gte: addDays(day, -30), $lte: day }, ...scope }),
      user.role === "HR"
        ? Payslip.aggregate<{ _id: { year: number; month: number }; net: number; count: number }>([
            { $match: { companyId: cid } },
            { $group: { _id: { year: "$year", month: "$month" }, net: { $sum: "$netPay" }, count: { $sum: 1 } } },
            { $sort: { "_id.year": -1, "_id.month": -1 } },
            { $limit: 1 },
          ])
        : Promise.resolve([]),
    ]);

  const pendingLeaveCount = await LeaveRequest.countDocuments({ companyId, status: "PENDING", ...empScope });
  const present = attendanceToday.find((a) => a._id === "PRESENT")?.n ?? 0;
  const late = attendanceToday.find((a) => a._id === "LATE")?.n ?? 0;
  const headcount = employees.length;

  const birthdays = employees
    .filter((e) => e.dateOfBirth)
    .map((e) => ({ e, ...daysUntilAnniversary(e.dateOfBirth as Date, day) }))
    .filter((b) => b.next <= in30)
    .sort((a, b) => a.days - b.days)
    .slice(0, 10)
    .map(({ e, next, days }) => ({
      employeeId: String(e._id),
      name: `${e.firstName} ${e.lastName ?? ""}`.trim(),
      code: e.code,
      photoUrl: e.photoUrl ?? null,
      date: dayString(next),
      inDays: days,
    }));

  const payroll = lastPayroll[0]
    ? { year: lastPayroll[0]._id.year, month: lastPayroll[0]._id.month, totalNet: Math.round(lastPayroll[0].net * 100) / 100, payslips: lastPayroll[0].count }
    : null;

  return {
    date: dayString(day),
    headcount: { total: headcount, newJoinersLast30Days: newJoiners, byDepartment: byDepartment.map((d) => ({ departmentId: d._id ? String(d._id) : null, name: d.name, count: d.count })) },
    attendanceToday: {
      present,
      late,
      checkedIn: present + late,
      onLeave,
      wfh,
      notCheckedIn: Math.max(0, headcount - present - late - onLeave),
      rate: headcount ? Math.round(((present + late) / headcount) * 1000) / 10 : 0,
    },
    pending: { leave: pendingLeaveCount, wfh: pendingWfh, regularization: pendingReg },
    pendingLeaves,
    upcomingBirthdays: birthdays,
    upcomingHolidays: holidays,
    payroll,
  };
}

/** Self-service dashboard for any company user with an employee profile. */
export async function myStats(user: AuthUser) {
  const companyId = user.companyId as string;
  const { day } = await today(companyId);
  const employeeId = user.employeeId;
  const [record, pendingLeave, pendingWfh, holidays, lastPayslip] = await Promise.all([
    employeeId ? Attendance.findOne({ companyId, employeeId, date: day }) : null,
    employeeId ? LeaveRequest.countDocuments({ companyId, employeeId, status: "PENDING" }) : 0,
    employeeId ? WfhRequest.countDocuments({ companyId, employeeId, status: "PENDING" }) : 0,
    Holiday.find({ companyId, endDate: { $gte: day } }).sort({ date: 1 }).limit(3),
    employeeId ? Payslip.findOne({ companyId, employeeId }).sort({ year: -1, month: -1 }).select("year month netPay status") : null,
  ]);
  return { date: dayString(day), today: record, pending: { leave: pendingLeave, wfh: pendingWfh }, upcomingHolidays: holidays, lastPayslip };
}

export async function platformStats() {
  const now = new Date();
  const [companies, activeCompanies, users, activeSubs, revenue, expiring] = await Promise.all([
    Company.countDocuments(),
    Company.countDocuments({ isActive: true }),
    User.countDocuments({ role: { $ne: "SUPER_ADMIN" } }),
    CompanySubscription.countDocuments({ status: "ACTIVE", startDate: { $lte: now }, endDate: { $gte: now } }),
    CompanySubscription.aggregate<{ _id: null; total: number }>([{ $match: { status: "ACTIVE" } }, { $group: { _id: null, total: { $sum: "$amount" } } }]),
    CompanySubscription.find({ status: "ACTIVE", endDate: { $gte: now, $lte: addDays(now, 30) } })
      .sort({ endDate: 1 })
      .limit(10)
      .populate({ path: "companyId", select: "name subdomain" }),
  ]);
  return { companies, activeCompanies, users, activeSubscriptions: activeSubs, totalRevenue: revenue[0]?.total ?? 0, expiringSoon: expiring };
}
