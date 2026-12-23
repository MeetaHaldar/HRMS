import { api, auth, createTenant, useTestDb } from "../../test/helpers";

useTestDb("holidays");

describe("holidays", () => {
  let t: Awaited<ReturnType<typeof createTenant>>;
  let other: Awaited<ReturnType<typeof createTenant>>;
  beforeAll(async () => {
    t = await createTenant("Acme");
    other = await createTenant("Globex");
  });

  it("HR adds holidays and everyone in the company can list them", async () => {
    const res = await api().post("/api/v1/holidays").set(auth(t.hr.token)).send({ name: "Diwali", date: "2026-11-08", days: 2 });
    expect(res.status).toBe(201);
    expect(res.body.data.endDate).toBe("2026-11-09T00:00:00.000Z");

    const list = await api().get("/api/v1/holidays?year=2026&sortBy=date&sortOrder=asc").set(auth(t.employee.token));
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);

    const upd = await api().patch(`/api/v1/holidays/${res.body.data.id}`).set(auth(t.hr.token)).send({ days: 1 });
    expect(upd.body.data.endDate).toBe("2026-11-08T00:00:00.000Z");

    // Isolation
    const theirs = await api().get("/api/v1/holidays?year=2026").set(auth(other.employee.token));
    expect(theirs.body.data).toHaveLength(0);
    expect((await api().delete(`/api/v1/holidays/${res.body.data.id}`).set(auth(other.hr.token))).status).toBe(404);
  });

  it("validates dates", async () => {
    const res = await api().post("/api/v1/holidays").set(auth(t.hr.token)).send({ name: "Bad", date: "08/11/2026" });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe("date");
  });

  it("forbids employees from adding holidays", async () => {
    const res = await api().post("/api/v1/holidays").set(auth(t.employee.token)).send({ name: "Free day", date: "2026-12-01" });
    expect(res.status).toBe(403);
  });
});
