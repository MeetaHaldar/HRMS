import { defineRoutes } from "../../utils/route";
import { ADMIN_MANAGER, STAFF } from "../../utils/roles";
import { emptyBody } from "../../utils/validators";
import * as c from "./attendance.controller";
import * as s from "./attendance.schema";

const r = defineRoutes("/attendance", "Attendance");
r.post("/check-in", { summary: "Check in for today", roles: STAFF, body: emptyBody }, c.checkIn);
r.post("/check-out", { summary: "Check out for today", roles: STAFF, body: emptyBody, status: 200 }, c.checkOut);
r.get("/today", { summary: "Own attendance for today", roles: STAFF }, c.today);
r.get("/", { summary: "Attendance records (own, reports or all)", roles: STAFF, query: s.listAttendanceQuery }, c.list);
r.get("/daily", { summary: "Daily report: checked in, yet to check in, on leave, WFH", roles: ADMIN_MANAGER, query: s.dailyQuery }, c.daily);
r.get("/monthly", { summary: "Monthly calendar for one employee", roles: STAFF, query: s.monthlyQuery }, c.monthly);
r.get("/summary", { summary: "Per-day attendance counts for a month", roles: ADMIN_MANAGER, query: s.summaryQuery }, c.summary);

export default r;
