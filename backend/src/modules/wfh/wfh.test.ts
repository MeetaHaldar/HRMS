import { api, auth, createTenant, useTestDb } from "../../test/helpers";

useTestDb("wfh");

describe("wfh", () => {
  let t: Awaited<ReturnType<typeof createTenant>>;
  let other: Awaited<ReturnType<typeof createTenant>>;
  beforeAll(async () => {
    t = await createTenant("Acme");
    other = await createTenant("Globex");
    await api().put("/api/v1/settings/wfh").set(auth(t.hr.token)).send({ allowedDaysPerMonth: 2, carryForward: false });
  });

  it("applies within the monthly allowance and gets approved", async () => {
    const req = await api()
      .post("/api/v1/wfh")
      .set(auth(t.employee.token))
      .send({ startDate: "2027-03-01", endDate: "2027-03-02", reason: "Plumber visit" });
    expect(req.status).toBe(201);
    expect(req.body.data.days).toBe(2);

    const over = await api().post("/api/v1/wfh").set(auth(t.employee.token)).send({ startDate: "2027-03-04", endDate: "2027-03-04", reason: "More" });
    expect(over.status).toBe(400);

    const ok = await api().post(`/api/v1/wfh/${req.body.data.id}/approve`).set(auth(t.manager.token)).send({});
    expect(ok.status).toBe(200);

    const summary = await api().get("/api/v1/wfh/summary?month=2027-03").set(auth(t.employee.token));
    expect(summary.body.data).toEqual({ allowed: 2, approved: 2, pending: 0, remaining: 0 });
  });

  it("validates input", async () => {
    const res = await api().post("/api/v1/wfh").set(auth(t.employee.token)).send({ startDate: "2027-03-30", endDate: "2027-04-02", reason: "Spans months" });
    expect(res.status).toBe(400);
  });

  it("blocks unauthorized decisions and other tenants", async () => {
    const req = await api().post("/api/v1/wfh").set(auth(t.manager.token)).send({ startDate: "2027-06-01", endDate: "2027-06-01", reason: "Focus day" });
    expect(req.status).toBe(201);
    expect((await api().post(`/api/v1/wfh/${req.body.data.id}/approve`).set(auth(t.employee.token)).send({})).status).toBe(403);
    expect((await api().post(`/api/v1/wfh/${req.body.data.id}/approve`).set(auth(other.hr.token)).send({})).status).toBe(404);
    expect((await api().post(`/api/v1/wfh/${req.body.data.id}/approve`).set(auth(t.hr.token)).send({})).status).toBe(200);
    const theirs = await api().get("/api/v1/wfh").set(auth(other.hr.token));
    expect(theirs.body.data).toHaveLength(0);
  });
});
