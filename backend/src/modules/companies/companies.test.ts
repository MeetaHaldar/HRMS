import { api, auth, createSuperAdmin, createTenant, PASSWORD, useTestDb } from "../../test/helpers";

useTestDb("companies");

describe("companies", () => {
  let sa: Awaited<ReturnType<typeof createSuperAdmin>>;
  let t: Awaited<ReturnType<typeof createTenant>>;
  let other: Awaited<ReturnType<typeof createTenant>>;
  beforeAll(async () => {
    sa = await createSuperAdmin();
    t = await createTenant("Acme");
    other = await createTenant("Globex");
  });

  it("super admin registers a company with an HR admin who can log in", async () => {
    const res = await api()
      .post("/api/v1/companies")
      .set(auth(sa.token))
      .send({
        name: "Initech",
        subdomain: "initech",
        email: "contact@initech.test",
        timezone: "Asia/Kolkata",
        admin: { name: "Bill", email: "bill@initech.test", password: PASSWORD },
      });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ name: "Initech", subdomain: "initech", admin: { role: "HR" } });

    const login = await api().post("/api/v1/auth/login").send({ email: "bill@initech.test", password: PASSWORD });
    expect(login.status).toBe(200);
    expect(login.body.data.user.companyId).toBe(res.body.data.id);

    const list = await api().get("/api/v1/companies?search=init").set(auth(sa.token));
    expect(list.status).toBe(200);
    expect(list.body.meta.total).toBe(1);
  });

  it("validates input", async () => {
    const res = await api()
      .post("/api/v1/companies")
      .set(auth(sa.token))
      .send({ name: "X", subdomain: "bad domain!", email: "nope", timezone: "Mars/Base" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("blocks company users from platform routes", async () => {
    expect((await api().get("/api/v1/companies").set(auth(t.hr.token))).status).toBe(403);
    expect((await api().get("/api/v1/companies")).status).toBe(401);
  });

  it("lets HR read and update only their own company profile", async () => {
    const me = await api().get("/api/v1/companies/me").set(auth(t.hr.token));
    expect(me.status).toBe(200);
    expect(me.body.data.id).toBe(t.companyId);

    const upd = await api().patch("/api/v1/companies/me").set(auth(t.hr.token)).send({ city: "Pune" });
    expect(upd.status).toBe(200);
    expect(upd.body.data.city).toBe("Pune");

    const emp = await api().patch("/api/v1/companies/me").set(auth(t.employee.token)).send({ city: "X" });
    expect(emp.status).toBe(403);
    // Tenant isolation: HR cannot reach another company by id.
    expect((await api().get(`/api/v1/companies/${other.companyId}`).set(auth(t.hr.token))).status).toBe(403);
  });
});
