import { Types } from "mongoose";
import type { z } from "zod";
import type { AuthUser } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { dayString, eachDay, localNow, minutesOf, monthRange } from "../../utils/dates";
import { paginate, searchRegex } from "../../utils/pagination";
import { employeeScope, requireEmployee, visibleEmployeeIds } from "../employees/employee.access";
import { Employee } from "../employees/employee.model";
import { holidayDays } from "../holidays/calendar";
import { LeaveRequest } from "../leave/leave.model";
import { getSettings, getTimeZone } from "../settings/settings.service";
import { WfhRequest } from "../wfh/wfh.model";
import { Attendance } from "./attendance.model";
import type * as s from "./attendance.schema";

const EMP_SELECT = "code firstName lastName email phone photoUrl departmentId designationId joinDate";

export async function today(companyId: string) {
  return localNow(await getTimeZone(companyId));
}

export async function checkIn(user: AuthUser) {
  const employeeId = requireEmployee(user);
  const companyId = user.companyId as string;
  const [{ day, minutes }, settings] = await Promise.all([today(companyId), getSettings(companyId)]);
  const shift = settings.workShift;
  const late = minutes > minutesOf(shift?.startTime ?? "09:00") + (shift?.graceMinutes ?? 0);
  try {
    return await Attendance.create({
      companyId,
      employeeId,
      date: day,
      checkIn: new Date(),
      status: late ? "LATE" : "PRESENT",
      createdBy: user.id,
    });
  } catch (err) {
    if ((err as { code?: number }).code === 11000) throw AppError.conflict("You have already checked in today");
    throw err;
  }
}

export async function checkOut(user: AuthUser) {
  const employeeId = requireEmployee(user);
  const { day } = await today(user.companyId as string);
  const rec = await Attendance.findOne({ companyId: user.companyId, employeeId, date: day });
  if (!rec?.checkIn) throw AppError.badRequest("You have not checked in today");
  if (rec.checkOut) throw AppError.conflict("You have already checked out today");
  rec.checkOut = new Date();
  rec.workMinutes = Math.round((rec.checkOut.getTime() - rec.checkIn.getTime()) / 60000);
  rec.updatedBy = new Types.ObjectId(user.id);
  return rec.save();
}

export async function myToday(user: AuthUser) {
  const employeeId = requireEmployee(user);
  const { day } = await today(user.companyId as string);
  return { date: dayString(day), record: await Attendance.findOne({ companyId: user.companyId, employeeId, date: day }) };
}

export async function list(user: AuthUser, q: z.output<typeof s.listAttendanceQuery>) {
  const filter: Record<string, unknown> = { companyId: user.companyId, ...(await employeeScope(user, q.employeeId)) };
  if (q.status) filter.status = q.status;
  if (q.from || q.to) filter.date = { ...(q.from ? { $gte: q.from } : {}), ...(q.to ? { $lte: q.to } : {}) };
  return paginate(Attendance, filter, { ...q, populate: { path: "employeeId", select: EMP_SELECT } });
}

/** Approved leave / WFH requests overlapping a date range, keyed by employee. */
async function approvedOverlaps(companyId: string, start: Date, end: Date, employeeIds?: Types.ObjectId[]) {
  const filter = {
    companyId,
    status: "APPROVED",
    startDate: { $lte: end },
    endDate: { $gte: start },
    ...(employeeIds ? { employeeId: { $in: employeeIds } } : {}),
  };
  const [leaves, wfh] = await Promise.all([
    LeaveRequest.find(filter).populate({ path: "leaveTypeId", select: "name isPaid" }),
    WfhRequest.find(filter),
  ]);
  return { leaves, wfh };
}

const covers = (r: { startDate: Date; endDate: Date }, d: Date) => r.startDate <= d && r.endDate >= d;

/** Who is in, out, on leave or working from home on a given day. */
export async function daily(user: AuthUser, q: z.output<typeof s.dailyQuery>) {
  const companyId = user.companyId as string;
  const date = q.date ?? (await today(companyId)).day;
  const visible = await visibleEmployeeIds(user);

  const empFilter: Record<string, unknown> = { companyId, deletedAt: null, status: "ACTIVE", joinDate: { $lte: date } };
  if (visible) empFilter._id = { $in: visible };
  if (q.departmentId) empFilter.departmentId = q.departmentId;
  if (q.search) {
    const rx = searchRegex(q.search);
    empFilter.$or = [{ firstName: rx }, { lastName: rx }, { code: rx }, { email: rx }];
  }
  const employees = await Employee.find(empFilter, EMP_SELECT)
    .sort({ firstName: 1, _id: 1 })
    .populate([{ path: "departmentId", select: "name" }, { path: "designationId", select: "name" }]);
  const ids = employees.map((e) => e._id);

  const [records, { leaves, wfh }, holidays, settings] = await Promise.all([
    Attendance.find({ companyId, date, employeeId: { $in: ids } }),
    approvedOverlaps(companyId, date, date, ids),
    holidayDays(companyId, date, date),
    getSettings(companyId),
  ]);
  const recordBy = new Map(records.map((r) => [String(r.employeeId), r]));
  const leaveBy = new Map(leaves.map((l) => [String(l.employeeId), l]));
  const wfhBy = new Map(wfh.filter((w) => covers(w, date)).map((w) => [String(w.employeeId), w]));
  const isWorkingDay = (settings.workShift?.workingDays ?? []).includes(date.getUTCDay()) && !holidays.has(dayString(date));

  const rows = employees.map((e) => {
    const id = String(e._id);
    const record = recordBy.get(id) ?? null;
    const leave = leaveBy.get(id) ?? null;
    const wfhReq = wfhBy.get(id) ?? null;
    const status = record ? record.status : leave ? "ON_LEAVE" : !isWorkingDay ? "OFF" : "NOT_CHECKED_IN";
    return { employee: e, status, attendance: record, leave, wfh: wfhReq };
  });

  const counts = {
    total: rows.length,
    checkedIn: rows.filter((r) => r.attendance).length,
    late: rows.filter((r) => r.attendance?.status === "LATE").length,
    onLeave: rows.filter((r) => r.leave).length,
    wfh: rows.filter((r) => r.wfh).length,
    yetToCheckIn: rows.filter((r) => r.status === "NOT_CHECKED_IN").length,
  };
  const pick: Record<(typeof s.DAILY_CATEGORIES)[number], (r: (typeof rows)[number]) => boolean> = {
    all: () => true,
    checked_in: (r) => !!r.attendance,
    late: (r) => r.attendance?.status === "LATE",
    on_leave: (r) => !!r.leave,
    wfh: (r) => !!r.wfh,
    yet_to_check_in: (r) => r.status === "NOT_CHECKED_IN",
  };
  const filtered = rows.filter(pick[q.category]);
  const start = (q.page - 1) * q.pageSize;
  return {
    data: filtered.slice(start, start + q.pageSize),
    meta: {
      page: q.page,
      pageSize: q.pageSize,
      total: filtered.length,
      totalPages: Math.max(1, Math.ceil(filtered.length / q.pageSize)),
      date: dayString(date),
      isWorkingDay,
      counts,
    },
  };
}

export type DayStatus = "PRESENT" | "LATE" | "ABSENT" | "ON_LEAVE" | "WFH" | "HOLIDAY" | "WEEKEND" | "UPCOMING" | "NOT_JOINED";

/** Per-day attendance calendar for one employee and month. */
export async function monthly(user: AuthUser, q: z.output<typeof s.monthlyQuery>) {
  const companyId = user.companyId as string;
  const employeeId = q.employeeId ?? requireEmployee(user);
  await employeeScope(user, employeeId);
  const emp = await Employee.findOne({ _id: employeeId, companyId, deletedAt: null }, EMP_SELECT);
  if (!emp) throw AppError.notFound("Employee");

  const { start, end } = monthRange(q.month.year, q.month.month);
  const last = new Date(end.getTime() - 1);
  const [records, { leaves, wfh }, holidays, settings, now] = await Promise.all([
    Attendance.find({ companyId, employeeId, date: { $gte: start, $lt: end } }),
    approvedOverlaps(companyId, start, last, [emp._id]),
    holidayDays(companyId, start, last),
    getSettings(companyId),
    today(companyId),
  ]);
  const recordBy = new Map(records.map((r) => [dayString(r.date), r]));
  const weekdays = new Set(settings.workShift?.workingDays ?? [1, 2, 3, 4, 5]);

  const days = [...eachDay(start, last)].map((d) => {
    const key = dayString(d);
    const record = recordBy.get(key) ?? null;
    const leave = leaves.find((l) => covers(l, d));
    const onWfh = wfh.some((w) => covers(w, d));
    let status: DayStatus;
    if (record) status = record.status as DayStatus;
    else if (d < emp.joinDate) status = "NOT_JOINED";
    else if (holidays.has(key)) status = "HOLIDAY";
    else if (!weekdays.has(d.getUTCDay())) status = "WEEKEND";
    else if (leave) status = "ON_LEAVE";
    else if (d >= now.day) status = "UPCOMING";
    else if (onWfh) status = "WFH";
    else status = "ABSENT";
    return {
      date: key,
      status,
      wfh: onWfh,
      checkIn: record?.checkIn ?? null,
      checkOut: record?.checkOut ?? null,
      workMinutes: record?.workMinutes ?? 0,
      regularized: record?.regularized ?? false,
      leaveType: leave ? (leave.leaveTypeId as unknown as { name?: string })?.name ?? null : null,
    };
  });
  const count = (st: DayStatus) => days.filter((d) => d.status === st).length;
  return {
    employee: emp,
    month: `${q.month.year}-${String(q.month.month).padStart(2, "0")}`,
    days,
    summary: {
      present: count("PRESENT"),
      late: count("LATE"),
      absent: count("ABSENT"),
      onLeave: count("ON_LEAVE"),
      wfh: days.filter((d) => d.wfh).length,
      holidays: count("HOLIDAY"),
      workMinutes: days.reduce((a, d) => a + d.workMinutes, 0),
    },
  };
}

/** Per-day counts across the visible workforce, for charts. */
export async function summary(user: AuthUser, q: z.output<typeof s.summaryQuery>) {
  const companyId = user.companyId as string;
  const { start, end } = monthRange(q.month.year, q.month.month);
  const last = new Date(end.getTime() - 1);
  const visible = await visibleEmployeeIds(user);
  const match: Record<string, unknown> = { companyId: new Types.ObjectId(companyId), date: { $gte: start, $lt: end } };
  if (visible) match.employeeId = { $in: visible };

  const [agg, { leaves, wfh }, holidays, settings, headcount] = await Promise.all([
    Attendance.aggregate<{ _id: { date: Date; status: string }; n: number }>([
      { $match: match },
      { $group: { _id: { date: "$date", status: "$status" }, n: { $sum: 1 } } },
    ]),
    approvedOverlaps(companyId, start, last, visible ?? undefined),
    holidayDays(companyId, start, last),
    getSettings(companyId),
    Employee.countDocuments({ companyId, deletedAt: null, status: "ACTIVE", ...(visible ? { _id: { $in: visible } } : {}) }),
  ]);
  const weekdays = new Set(settings.workShift?.workingDays ?? [1, 2, 3, 4, 5]);
  return [...eachDay(start, last)].map((d) => {
    const key = dayString(d);
    const at = (st: string) => agg.find((a) => dayString(a._id.date) === key && a._id.status === st)?.n ?? 0;
    const isHoliday = holidays.has(key);
    return {
      date: key,
      isWorkingDay: weekdays.has(d.getUTCDay()) && !isHoliday,
      isHoliday,
      present: at("PRESENT"),
      late: at("LATE"),
      onLeave: leaves.filter((l) => covers(l, d)).length,
      wfh: wfh.filter((w) => covers(w, d)).length,
      headcount,
    };
  });
}
