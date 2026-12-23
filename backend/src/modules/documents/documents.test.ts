import { api, auth, createTenant, useTestDb } from "../../test/helpers";

useTestDb("documents");

describe("documents", () => {
  let t: Awaited<ReturnType<typeof createTenant>>;
  let other: Awaited<ReturnType<typeof createTenant>>;
  beforeAll(async () => {
    t = await createTenant("Acme");
    other = await createTenant("Globex");
  });

  it("HR manages folders and files with trash and restore", async () => {
    const org = await api().post("/api/v1/documents/folders").set(auth(t.hr.token)).send({ name: "Policies", scope: "ORG" });
    expect(org.status).toBe(201);
    const file = await api()
      .post("/api/v1/documents/files")
      .set(auth(t.hr.token))
      .send({ folderId: org.body.data.id, name: "Handbook.pdf", url: "https://files.example.com/handbook.pdf", mimeType: "application/pdf" });
    expect(file.status).toBe(201);

    const empFiles = await api().get(`/api/v1/documents/files?folderId=${org.body.data.id}`).set(auth(t.employee.token));
    expect(empFiles.body.data).toHaveLength(1);

    expect((await api().post("/api/v1/documents/trash").set(auth(t.hr.token)).send({ type: "folder", id: org.body.data.id })).status).toBe(200);
    const trash = await api().get("/api/v1/documents/trash").set(auth(t.hr.token));
    expect(trash.body.data.folders).toHaveLength(1);
    expect(trash.body.data.files).toHaveLength(1);

    expect((await api().post("/api/v1/documents/trash/restore").set(auth(t.hr.token)).send({ type: "folder", id: org.body.data.id })).status).toBe(200);
    const restored = await api().get(`/api/v1/documents/files?folderId=${org.body.data.id}`).set(auth(t.hr.token));
    expect(restored.body.data).toHaveLength(1);
  });

  it("validates input", async () => {
    const res = await api().post("/api/v1/documents/folders").set(auth(t.hr.token)).send({ name: "Mine", scope: "EMPLOYEE" });
    expect(res.status).toBe(400);
    const badUrl = await api()
      .post("/api/v1/documents/files")
      .set(auth(t.hr.token))
      .send({ folderId: "0123456789abcdef01234567", name: "x", url: "javascript:alert(1)" });
    expect(badUrl.status).toBe(400);
  });

  it("keeps employee folders private and tenants isolated", async () => {
    const mine = await api()
      .post("/api/v1/documents/folders")
      .set(auth(t.hr.token))
      .send({ name: "Manager docs", scope: "EMPLOYEE", employeeId: String(t.manager.employee._id) });
    expect(mine.status).toBe(201);

    const asEmployee = await api().get("/api/v1/documents/folders?scope=EMPLOYEE").set(auth(t.employee.token));
    expect(asEmployee.body.data).toHaveLength(0);
    expect((await api().get(`/api/v1/documents/files?folderId=${mine.body.data.id}`).set(auth(t.employee.token))).status).toBe(404);

    const asOwner = await api()
      .post("/api/v1/documents/files")
      .set(auth(t.manager.token))
      .send({ folderId: mine.body.data.id, name: "ID.png", url: "https://files.example.com/id.png" });
    expect(asOwner.status).toBe(201);

    expect((await api().post("/api/v1/documents/folders").set(auth(t.employee.token)).send({ name: "X", scope: "ORG" })).status).toBe(403);
    expect((await api().get(`/api/v1/documents/files/${asOwner.body.data.id}`).set(auth(other.hr.token))).status).toBe(404);
    const theirs = await api().get("/api/v1/documents/folders").set(auth(other.hr.token));
    expect(theirs.body.data).toHaveLength(0);
  });
});
