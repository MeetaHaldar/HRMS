import { api, auth, createEmployee, createTenant, PASSWORD, useTestDb } from "../../test/helpers";

useTestDb("users");

describe("users", () => {
  let t: Awaited<ReturnType<typeof createTenant>>;
  let other: Awaited<ReturnType<typeof createTenant>>;
  beforeAll(async () => {
    t = await createTenant("Acme");
    other = await createTenant("Globex");
  });

  it("HR creates an account for an employee and changes its role", async () => {
    const emp = await createEmployee(t.company._id);
    const res = await api()
      .post("/api/v1/users")
      .set(auth(t.hr.token))
      .send({ name: "New Person", email: "new.person@test.local", password: PASSWORD, role: "EMPLOYEE", employeeId: String(emp._id) });
    expect(res.status).toBe(201);
    expect(res.body.data.passwordHash).toBeUndefined();

    const upd = await api().patch(`/api/v1/users/${res.body.data.id}`).set(auth(t.hr.token)).send({ role: "MANAGER" });
    expect(upd.status).toBe(200);
    expect(upd.body.data.role).toBe("MANAGER");

    const list = await api().get("/api/v1/users?role=MANAGER").set(auth(t.hr.token));
    expect(list.body.data.every((u: { companyId: string }) => u.companyId === t.companyId)).toBe(true);
  });

  it("validates input and forbids creating platform admins", async () => {
    const bad = await api().post("/api/v1/users").set(auth(t.hr.token)).send({ name: "A", email: "x", password: "short", role: "BOSS" });
    expect(bad.status).toBe(400);
    const sa = await api()
      .post("/api/v1/users")
      .set(auth(t.hr.token))
      .send({ name: "Evil", email: "evil@test.local", password: PASSWORD, role: "SUPER_ADMIN" });
    expect(sa.status).toBe(403);
  });

  it("denies employees and other tenants", async () => {
    expect((await api().get("/api/v1/users").set(auth(t.employee.token))).status).toBe(403);
    const foreign = await api().get(`/api/v1/users/${t.employee.user._id}`).set(auth(other.hr.token));
    expect(foreign.status).toBe(404);
    const patch = await api().patch(`/api/v1/users/${t.employee.user._id}`).set(auth(other.hr.token)).send({ isActive: false });
    expect(patch.status).toBe(404);
  });
});
