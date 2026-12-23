import { api, auth, createSuperAdmin, createTenant, useTestDb } from "../../test/helpers";

useTestDb("subscriptions");

describe("subscriptions", () => {
  let sa: Awaited<ReturnType<typeof createSuperAdmin>>;
  let t: Awaited<ReturnType<typeof createTenant>>;
  let other: Awaited<ReturnType<typeof createTenant>>;
  beforeAll(async () => {
    sa = await createSuperAdmin();
    t = await createTenant("Acme");
    other = await createTenant("Globex");
  });

  it("creates a plan, subscribes a company and shows it in the company's history", async () => {
    const plan = await api()
      .post("/api/v1/subscriptions/plans")
      .set(auth(sa.token))
      .send({ title: "Pro", maxEmployees: 200, price: 1000, discountPercent: 10, duration: "YEARLY" });
    expect(plan.status).toBe(201);

    const plans = await api().get("/api/v1/subscriptions/plans").set(auth(t.hr.token));
    expect(plans.status).toBe(200);
    expect(plans.body.data[0].finalPrice).toBe(900);

    const sub = await api()
      .post("/api/v1/subscriptions")
      .set(auth(sa.token))
      .send({ companyId: t.companyId, planId: plan.body.data.id, startDate: "2026-01-01" });
    expect(sub.status).toBe(201);
    expect(sub.body.data).toMatchObject({ amount: 900, planTitle: "Pro", endDate: "2026-12-31T00:00:00.000Z" });

    const mine = await api().get("/api/v1/subscriptions/me").set(auth(t.hr.token));
    expect(mine.body.data).toHaveLength(1);
    // Isolation: another company's history is empty.
    const theirs = await api().get("/api/v1/subscriptions/me").set(auth(other.hr.token));
    expect(theirs.body.data).toHaveLength(0);
  });

  it("validates plan input", async () => {
    const res = await api().post("/api/v1/subscriptions/plans").set(auth(sa.token)).send({ title: "Bad", price: -1, duration: "WEEKLY" });
    expect(res.status).toBe(400);
  });

  it("only super admins manage plans and subscriptions", async () => {
    const res = await api()
      .post("/api/v1/subscriptions/plans")
      .set(auth(t.hr.token))
      .send({ title: "Hack", maxEmployees: 1, price: 0, duration: "MONTHLY" });
    expect(res.status).toBe(403);
    expect((await api().get("/api/v1/subscriptions").set(auth(t.hr.token))).status).toBe(403);
    expect((await api().get("/api/v1/subscriptions/me").set(auth(t.employee.token))).status).toBe(403);
  });
});
