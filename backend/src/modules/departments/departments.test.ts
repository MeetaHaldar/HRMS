import { api, auth, createTenant, useTestDb } from "../../test/helpers";

useTestDb("departments");

describe("departments and designations", () => {
  let t: Awaited<ReturnType<typeof createTenant>>;
  let other: Awaited<ReturnType<typeof createTenant>>;
  beforeAll(async () => {
    t = await createTenant("Acme");
    other = await createTenant("Globex");
  });

  it("HR manages departments and designations", async () => {
    const dep = await api().post("/api/v1/departments").set(auth(t.hr.token)).send({ name: "Engineering", code: "eng" });
    expect(dep.status).toBe(201);
    expect(dep.body.data.code).toBe("ENG");

    const dup = await api().post("/api/v1/departments").set(auth(t.hr.token)).send({ name: "Eng 2", code: "ENG" });
    expect(dup.status).toBe(409);

    const des = await api()
      .post("/api/v1/designations")
      .set(auth(t.hr.token))
      .send({ name: "Developer", code: "DEV", departmentId: dep.body.data.id });
    expect(des.status).toBe(201);

    const list = await api().get("/api/v1/departments?search=eng").set(auth(t.employee.token));
    expect(list.status).toBe(200);
    expect(list.body.data[0]).toMatchObject({ name: "Engineering", employeeCount: 0 });
    expect(list.body.meta).toMatchObject({ page: 1, total: 1 });

    const upd = await api().patch(`/api/v1/departments/${dep.body.data.id}`).set(auth(t.hr.token)).send({ description: "Builds things" });
    expect(upd.body.data.description).toBe("Builds things");

    // Tenant isolation: the same code is free in another company, and ids do not leak across tenants.
    expect((await api().post("/api/v1/departments").set(auth(other.hr.token)).send({ name: "Engineering", code: "ENG" })).status).toBe(201);
    expect((await api().get(`/api/v1/departments/${dep.body.data.id}`).set(auth(other.hr.token))).status).toBe(404);
    expect((await api().delete(`/api/v1/departments/${dep.body.data.id}`).set(auth(other.hr.token))).status).toBe(404);

    expect((await api().delete(`/api/v1/departments/${dep.body.data.id}`).set(auth(t.hr.token))).status).toBe(200);
  });

  it("validates input", async () => {
    const res = await api().post("/api/v1/departments").set(auth(t.hr.token)).send({ name: "", code: "bad code!" });
    expect(res.status).toBe(400);
    const badId = await api().get("/api/v1/departments/not-an-id").set(auth(t.hr.token));
    expect(badId.status).toBe(400);
    const badSort = await api().get("/api/v1/departments?sortBy=password").set(auth(t.hr.token));
    expect(badSort.status).toBe(400);
  });

  it("forbids non-HR writes", async () => {
    const res = await api().post("/api/v1/departments").set(auth(t.employee.token)).send({ name: "Sales", code: "SAL" });
    expect(res.status).toBe(403);
    expect((await api().get("/api/v1/departments")).status).toBe(401);
  });
});
