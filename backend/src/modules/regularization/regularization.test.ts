import { api, auth, createTenant, useTestDb } from "../../test/helpers";

useTestDb("regularization");

const lastMonth = () => {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - 1);
  return d.toISOString().slice(0, 7);
};

describe("regularization", () => {
  let t: Awaited<ReturnType<typeof createTenant>>;
  let other: Awaited<ReturnType<typeof createTenant>>;
  beforeAll(async () => {
    t = await createTenant("Acme");
    other = await createTenant("Globex");
  });

  it("regularizes an absent day after manager approval", async () => {
    const month = lastMonth();
    const eligible = await api().get(`/api/v1/regularization/eligible?month=${month}`).set(auth(t.employee.token));
    expect(eligible.status).toBe(200);
    expect(eligible.body.data.length).toBeGreaterThan(0);
    const day = eligible.body.data[0].date;

    const req = await api().post("/api/v1/regularization").set(auth(t.employee.token)).send({ date: day, reason: "Forgot to check in" });
    expect(req.status).toBe(201);
    const dup = await api().post("/api/v1/regularization").set(auth(t.employee.token)).send({ date: day, reason: "Again" });
    expect(dup.status).toBe(400);

    expect((await api().post(`/api/v1/regularization/${req.body.data.id}/approve`).set(auth(t.manager.token)).send({})).status).toBe(200);

    const cal = await api().get(`/api/v1/attendance/monthly?month=${month}`).set(auth(t.employee.token));
    expect(cal.body.data.days.find((d: { date: string }) => d.date === day)).toMatchObject({ status: "PRESENT", regularized: true });

    const summary = await api().get(`/api/v1/regularization/summary?month=${month}`).set(auth(t.employee.token));
    expect(summary.body.data).toMatchObject({ approved: 1, pending: 0 });
  });

  it("validates input", async () => {
    expect((await api().post("/api/v1/regularization").set(auth(t.employee.token)).send({ date: "yesterday", reason: "x" })).status).toBe(400);
    // A future date is never eligible.
    expect((await api().post("/api/v1/regularization").set(auth(t.employee.token)).send({ date: "2099-01-05", reason: "Future" })).status).toBe(400);
  });

  it("blocks unauthorized decisions and other tenants", async () => {
    const month = lastMonth();
    const eligible = await api().get(`/api/v1/regularization/eligible?month=${month}`).set(auth(t.employee.token));
    const req = await api().post("/api/v1/regularization").set(auth(t.employee.token)).send({ date: eligible.body.data[0].date, reason: "Network outage" });
    expect(req.status).toBe(201);
    expect((await api().post(`/api/v1/regularization/${req.body.data.id}/approve`).set(auth(t.employee.token)).send({})).status).toBe(403);
    expect((await api().post(`/api/v1/regularization/${req.body.data.id}/approve`).set(auth(other.manager.token)).send({})).status).toBe(404);
    expect((await api().get(`/api/v1/regularization/eligible?month=${month}&employeeId=${t.employee.employee._id}`).set(auth(other.hr.token))).status).toBe(404);
  });
});
