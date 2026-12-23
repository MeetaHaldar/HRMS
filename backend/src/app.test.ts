import { api, useTestDb } from "./test/helpers";

useTestDb("app");

describe("app", () => {
  it("reports health", async () => {
    const res = await api().get("/health");
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: "ok", db: "up" });
  });

  it("serves the OpenAPI document and Swagger UI", async () => {
    const spec = await api().get("/api/docs.json");
    expect(spec.status).toBe(200);
    expect(spec.body.openapi).toBe("3.1.0");
    expect(Object.keys(spec.body.paths)).toEqual(expect.arrayContaining(["/api/v1/employees", "/api/v1/leave/requests/{id}/approve"]));
    const ui = await api().get("/api/docs/");
    expect(ui.status).toBe(200);
    expect(ui.text).toContain("swagger");
  });

  it("returns the error envelope for unknown routes and bad JSON", async () => {
    const missing = await api().get("/api/v1/nope");
    expect(missing.status).toBe(404);
    expect(missing.body).toMatchObject({ success: false, error: { code: "NOT_FOUND" } });
    const bad = await api().post("/api/v1/auth/login").set("Content-Type", "application/json").send("{bad");
    expect(bad.status).toBe(400);
  });

  it("applies security headers and the CORS allowlist", async () => {
    const allowed = await api().get("/health").set("Origin", "http://localhost:5173");
    expect(allowed.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
    expect(allowed.headers["x-content-type-options"]).toBe("nosniff");
    const blocked = await api().get("/health").set("Origin", "https://evil.example");
    expect(blocked.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
