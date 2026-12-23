import { Employee } from "../employees/employee.model";
import { api, auth, createSuperAdmin, createTenant, useTestDb } from "../../test/helpers";

useTestDb("dashboard");

describe("dashboard", () => {
  let t: Awaited<ReturnType<typeof createTenant>>;
  let other: Awaited<ReturnType<typeof createTenant>>;
  beforeAll(async () => {
    t = await createTenant("Acme");
    other = await createTenant("Globex");
    // Birthday tomorrow (year of birth in the past).
    const tomorrow = new Date(Date.now() + 86_400_000);
    await Employee.updateOne(
      { _id: t.employee.employee._id },
      { dateOfBirth: new Date(Date.UTC(1995, tomorrow.getUTCMonth(), tomorrow.getUTCDate())) },
    );
  });

  it("returns headcount, attendance today, pending leaves and upcoming birthdays", async () => {
    await api().post("/api/v1/attendance/check-in").set(auth(t.employee.token)).send({});
    const res = await api().get("/api/v1/dashboard/stats").set(auth(t.hr.token));
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.headcount.total).toBe(2);
    expect(d.attendanceToday.checkedIn).toBe(1);
    expect(d.pending).toEqual({ leave: 0, wfh: 0, regularization: 0 });
    expect(d.upcomingBirthdays.map((b: { employeeId: string }) => b.employeeId)).toContain(String(t.employee.employee._id));

    const me = await api().get("/api/v1/dashboard/me").set(auth(t.employee.token));
    expect(me.body.data.today).toBeTruthy();

    const sa = await createSuperAdmin();
    const platform = await api().get("/api/v1/dashboard/platform").set(auth(sa.token));
    expect(platform.body.data.companies).toBe(2);
  });

  it("rejects unexpected query input", async () => {
    expect((await api().get("/api/v1/dashboard/stats?drop=1").set(auth(t.hr.token))).status).toBe(400);
  });

  it("restricts company stats and isolates tenants", async () => {
    expect((await api().get("/api/v1/dashboard/stats").set(auth(t.employee.token))).status).toBe(403);
    expect((await api().get("/api/v1/dashboard/platform").set(auth(t.hr.token))).status).toBe(403);
    const theirs = await api().get("/api/v1/dashboard/stats").set(auth(other.hr.token));
    expect(theirs.body.data.attendanceToday.checkedIn).toBe(0);
  });
});
