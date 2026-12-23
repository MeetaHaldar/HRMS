import { api, auth, createTenant, useTestDb } from "../../test/helpers";

useTestDb("settings");

describe("settings", () => {
  let t: Awaited<ReturnType<typeof createTenant>>;
  let other: Awaited<ReturnType<typeof createTenant>>;
  beforeAll(async () => {
    t = await createTenant("Acme");
    other = await createTenant("Globex");
  });

  it("HR updates policies and employees can read them", async () => {
    const shift = await api()
      .put("/api/v1/settings/work-shift")
      .set(auth(t.hr.token))
      .send({ startTime: "10:00", endTime: "19:00", graceMinutes: 10, workingDays: [1, 2, 3, 4, 5, 6] });
    expect(shift.status).toBe(200);
    expect(shift.body.data.workShift.startTime).toBe("10:00");

    expect((await api().put("/api/v1/settings/wfh").set(auth(t.hr.token)).send({ allowedDaysPerMonth: 6, carryForward: true })).status).toBe(200);
    const tax = await api().put("/api/v1/settings/tax").set(auth(t.hr.token)).send({ pan: "abcde1234f", tan: "ABCD12345E" });
    expect(tax.body.data.tax.pan).toBe("ABCDE1234F");

    const policies = await api().get("/api/v1/settings/policies").set(auth(t.employee.token));
    expect(policies.status).toBe(200);
    expect(policies.body.data.wfh.allowedDaysPerMonth).toBe(6);
    expect(policies.body.data.tax).toBeUndefined();

    // Isolation: the other company still has defaults.
    const theirs = await api().get("/api/v1/settings").set(auth(other.hr.token));
    expect(theirs.body.data.workShift.startTime).toBe("09:00");
  });

  it("validates settings", async () => {
    const res = await api()
      .put("/api/v1/settings/work-shift")
      .set(auth(t.hr.token))
      .send({ startTime: "18:00", endTime: "09:00", graceMinutes: 10, workingDays: [1] });
    expect(res.status).toBe(400);
    expect((await api().put("/api/v1/settings/tax").set(auth(t.hr.token)).send({ pan: "123" })).status).toBe(400);
  });

  it("keeps full settings HR-only", async () => {
    expect((await api().get("/api/v1/settings").set(auth(t.employee.token))).status).toBe(403);
    expect((await api().put("/api/v1/settings/wfh").set(auth(t.manager.token)).send({ allowedDaysPerMonth: 30, carryForward: true })).status).toBe(403);
  });
});
