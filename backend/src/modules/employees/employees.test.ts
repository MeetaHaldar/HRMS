import { api, auth, createEmployee, createTenant, PASSWORD, useTestDb } from "../../test/helpers";

useTestDb("employees");

describe("employees", () => {
  let t: Awaited<ReturnType<typeof createTenant>>;
  let other: Awaited<ReturnType<typeof createTenant>>;
  beforeAll(async () => {
    t = await createTenant("Acme");
    other = await createTenant("Globex");
  });

  it("HR creates an employee with a login, updates and soft-deletes them", async () => {
    const res = await api()
      .post("/api/v1/employees")
      .set(auth(t.hr.token))
      .send({
        code: "e-100",
        firstName: "Ada",
        lastName: "Lovelace",
        email: "ada@test.local",
        joinDate: "2025-03-01",
        dateOfBirth: "1995-12-10",
        managerId: String(t.manager.employee._id),
        account: { password: PASSWORD },
      });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ code: "E-100", fullName: "Ada Lovelace", account: { role: "EMPLOYEE" } });
    const id = res.body.data.id;

    expect((await api().post("/api/v1/auth/login").send({ email: "ada@test.local", password: PASSWORD })).status).toBe(200);

    const list = await api().get("/api/v1/employees?search=lovelace").set(auth(t.hr.token));
    expect(list.body.meta.total).toBe(1);

    expect((await api().patch(`/api/v1/employees/${id}`).set(auth(t.hr.token)).send({ phone: "+91 98765 43210" })).status).toBe(200);

    const reports = await api().get(`/api/v1/employees/${t.manager.employee._id}/reports`).set(auth(t.manager.token));
    expect(reports.body.data.map((e: { id: string }) => e.id)).toContain(id);

    expect((await api().delete(`/api/v1/employees/${id}`).set(auth(t.hr.token))).status).toBe(200);
    expect((await api().get(`/api/v1/employees/${id}`).set(auth(t.hr.token))).status).toBe(404);
    expect((await api().post("/api/v1/auth/login").send({ email: "ada@test.local", password: PASSWORD })).status).toBe(401);
  });

  it("validates input and cross-tenant references", async () => {
    const bad = await api().post("/api/v1/employees").set(auth(t.hr.token)).send({ code: "X", firstName: "", email: "nope", joinDate: "soon" });
    expect(bad.status).toBe(400);
    const foreignManager = await api()
      .post("/api/v1/employees")
      .set(auth(t.hr.token))
      .send({ code: "X1", firstName: "X", email: "x1@test.local", joinDate: "2025-01-01", managerId: String(other.manager.employee._id) });
    expect(foreignManager.status).toBe(400);
  });

  it("employees only see and edit their own record", async () => {
    const me = await api().get("/api/v1/employees/me").set(auth(t.employee.token));
    expect(me.status).toBe(200);
    expect(me.body.data.id).toBe(String(t.employee.employee._id));

    expect((await api().patch("/api/v1/employees/me").set(auth(t.employee.token)).send({ address: "221B Baker Street" })).status).toBe(200);
    // Fields outside the self-service whitelist are rejected.
    expect((await api().patch("/api/v1/employees/me").set(auth(t.employee.token)).send({ status: "ACTIVE" })).status).toBe(400);

    expect((await api().get("/api/v1/employees").set(auth(t.employee.token))).status).toBe(403);
    expect((await api().get(`/api/v1/employees/${t.manager.employee._id}`).set(auth(t.employee.token))).status).toBe(403);
    expect((await api().patch(`/api/v1/employees/${t.employee.employee._id}`).set(auth(t.employee.token)).send({ firstName: "Me" })).status).toBe(403);
  });

  it("managers see only their reporting tree; other tenants see nothing", async () => {
    const outsider = await createEmployee(t.company._id);
    const list = await api().get("/api/v1/employees").set(auth(t.manager.token));
    const ids = list.body.data.map((e: { id: string }) => e.id);
    expect(ids).toContain(String(t.employee.employee._id));
    expect(ids).not.toContain(String(outsider._id));

    expect((await api().get(`/api/v1/employees/${t.employee.employee._id}`).set(auth(other.hr.token))).status).toBe(404);
    const theirs = await api().get("/api/v1/employees").set(auth(other.hr.token));
    expect(theirs.body.data.every((e: { companyId: string }) => e.companyId === other.companyId)).toBe(true);
  });

  it("prevents reporting cycles", async () => {
    const res = await api()
      .patch(`/api/v1/employees/${t.manager.employee._id}`)
      .set(auth(t.hr.token))
      .send({ managerId: String(t.employee.employee._id) });
    expect(res.status).toBe(400);
  });
});
