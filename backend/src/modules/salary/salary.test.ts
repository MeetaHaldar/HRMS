import { api, auth, createTenant, useTestDb } from "../../test/helpers";

useTestDb("salary");

describe("salary components and templates", () => {
  let t: Awaited<ReturnType<typeof createTenant>>;
  let other: Awaited<ReturnType<typeof createTenant>>;
  beforeAll(async () => {
    t = await createTenant("Acme");
    other = await createTenant("Globex");
  });

  it("builds a template with a computed monthly breakdown", async () => {
    const post = (body: object) => api().post("/api/v1/salary/components").set(auth(t.hr.token)).send(body);
    const basic = await post({ kind: "EARNING", name: "Basic", code: "BASIC", calculationType: "PERCENT_OF_CTC", value: 50, isBasic: true });
    const hra = await post({ kind: "EARNING", name: "HRA", code: "HRA", calculationType: "PERCENT_OF_BASIC", value: 40 });
    const pf = await post({ kind: "DEDUCTION", name: "Provident fund", code: "PF", calculationType: "PERCENT_OF_BASIC", value: 12 });
    expect([basic.status, hra.status, pf.status]).toEqual([201, 201, 201]);

    const tpl = await api()
      .post("/api/v1/salary/templates")
      .set(auth(t.hr.token))
      .send({ name: "Standard", annualCtc: 1_200_000, componentIds: [basic.body.data.id, hra.body.data.id, pf.body.data.id] });
    expect(tpl.status).toBe(201);
    const b = tpl.body.data.breakdown;
    // Monthly CTC 100000: basic 50000, HRA 20000, special allowance 30000, PF 6000.
    expect(b.monthlyCtc).toBe(100000);
    expect(b.earnings.map((e: { amount: number }) => e.amount)).toEqual([50000, 20000, 30000]);
    expect(b.totalDeductions).toBe(6000);
    expect(b.netPay).toBe(94000);

    // A component in use cannot be deleted.
    expect((await api().delete(`/api/v1/salary/components/${basic.body.data.id}`).set(auth(t.hr.token))).status).toBe(409);
  });

  it("validates components", async () => {
    const res = await api()
      .post("/api/v1/salary/components")
      .set(auth(t.hr.token))
      .send({ kind: "EARNING", name: "Bonus", code: "BON", calculationType: "PERCENT_OF_CTC", value: 150 });
    expect(res.status).toBe(400);
  });

  it("is HR-only and tenant-isolated", async () => {
    expect((await api().get("/api/v1/salary/templates").set(auth(t.employee.token))).status).toBe(403);
    expect((await api().get("/api/v1/salary/components").set(auth(t.manager.token))).status).toBe(403);
    const theirs = await api().get("/api/v1/salary/components").set(auth(other.hr.token));
    expect(theirs.body.data).toHaveLength(0);
    const list = await api().get("/api/v1/salary/templates").set(auth(t.hr.token));
    expect((await api().get(`/api/v1/salary/templates/${list.body.data[0].id}`).set(auth(other.hr.token))).status).toBe(404);
  });
});
