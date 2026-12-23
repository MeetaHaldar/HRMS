import { api, auth, createTenant, useTestDb } from "../../test/helpers";

useTestDb("attendance");

describe("attendance", () => {
  let t: Awaited<ReturnType<typeof createTenant>>;
  let other: Awaited<ReturnType<typeof createTenant>>;
  beforeAll(async () => {
    t = await createTenant("Acme");
    other = await createTenant("Globex");
  });

  it("employee checks in once and out once; reports reflect it", async () => {
    const inRes = await api().post("/api/v1/attendance/check-in").set(auth(t.employee.token)).send({});
    expect(inRes.status).toBe(201);
    expect(["PRESENT", "LATE"]).toContain(inRes.body.data.status);
    expect((await api().post("/api/v1/attendance/check-in").set(auth(t.employee.token)).send({})).status).toBe(409);

    const out = await api().post("/api/v1/attendance/check-out").set(auth(t.employee.token)).send({});
    expect(out.status).toBe(200);
    expect(out.body.data.checkOut).toBeTruthy();

    const today = await api().get("/api/v1/attendance/today").set(auth(t.employee.token));
    expect(today.body.data.record.id).toBe(inRes.body.data.id);

    const daily = await api().get("/api/v1/attendance/daily?category=checked_in").set(auth(t.manager.token));
    expect(daily.status).toBe(200);
    expect(daily.body.data.map((r: { employee: { id: string } }) => r.employee.id)).toContain(String(t.employee.employee._id));
    expect(daily.body.meta.counts.checkedIn).toBe(1);

    const month = today.body.data.date.slice(0, 7);
    const cal = await api().get(`/api/v1/attendance/monthly?month=${month}`).set(auth(t.employee.token));
    expect(cal.status).toBe(200);
    expect(cal.body.data.days.find((d: { date: string }) => d.date === today.body.data.date).status).toMatch(/PRESENT|LATE/);

    const summary = await api().get(`/api/v1/attendance/summary?month=${month}`).set(auth(t.hr.token));
    expect(summary.status).toBe(200);

    // Isolation: the other company's report does not include this employee.
    const theirs = await api().get("/api/v1/attendance/daily").set(auth(other.hr.token));
    expect(theirs.body.meta.counts.checkedIn).toBe(0);
    const foreignCal = await api().get(`/api/v1/attendance/monthly?month=${month}&employeeId=${t.employee.employee._id}`).set(auth(other.hr.token));
    expect(foreignCal.status).toBe(404);
  });

  it("validates query parameters", async () => {
    expect((await api().get("/api/v1/attendance/monthly?month=2026-13").set(auth(t.employee.token))).status).toBe(400);
    expect((await api().get("/api/v1/attendance/daily?category=everyone").set(auth(t.hr.token))).status).toBe(400);
    expect((await api().post("/api/v1/attendance/check-in").set(auth(t.employee.token)).send({ at: "yesterday" })).status).toBe(400);
  });

  it("restricts reports and other people's data", async () => {
    expect((await api().get("/api/v1/attendance/daily").set(auth(t.employee.token))).status).toBe(403);
    const peek = await api().get(`/api/v1/attendance?employeeId=${t.manager.employee._id}`).set(auth(t.employee.token));
    expect(peek.status).toBe(403);
    // HR without an employee profile cannot check in.
    expect((await api().post("/api/v1/attendance/check-in").set(auth(t.hr.token)).send({})).status).toBe(400);
    expect((await api().post("/api/v1/attendance/check-in").send({})).status).toBe(401);
  });
});
