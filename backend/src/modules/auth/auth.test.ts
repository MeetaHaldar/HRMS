import { api, auth, createTenant, PASSWORD, useTestDb } from "../../test/helpers";

useTestDb("auth");

describe("auth", () => {
  let t: Awaited<ReturnType<typeof createTenant>>;
  beforeAll(async () => {
    t = await createTenant();
  });

  it("logs in, refreshes with rotation and logs out", async () => {
    const login = await api().post("/api/v1/auth/login").send({ email: t.employee.user.email, password: PASSWORD });
    expect(login.status).toBe(200);
    expect(login.body.success).toBe(true);
    expect(login.body.data.accessToken).toEqual(expect.any(String));
    expect(login.body.data.user.role).toBe("EMPLOYEE");
    expect(login.body.data.user.passwordHash).toBeUndefined();

    const { refreshToken } = login.body.data;
    const refreshed = await api().post("/api/v1/auth/refresh").send({ refreshToken });
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.data.refreshToken).not.toBe(refreshToken);

    // Reusing the rotated token fails and revokes the family.
    const reuse = await api().post("/api/v1/auth/refresh").send({ refreshToken });
    expect(reuse.status).toBe(401);
    const afterReuse = await api().post("/api/v1/auth/refresh").send({ refreshToken: refreshed.body.data.refreshToken });
    expect(afterReuse.status).toBe(401);

    const me = await api().get("/api/v1/auth/me").set(auth(login.body.data.accessToken));
    expect(me.status).toBe(200);
    expect(me.body.data.email).toBe(t.employee.user.email);
  });

  it("rejects invalid credentials without revealing which part is wrong", async () => {
    const wrong = await api().post("/api/v1/auth/login").send({ email: t.employee.user.email, password: "Wrong1234" });
    const unknown = await api().post("/api/v1/auth/login").send({ email: "nobody@test.local", password: "Wrong1234" });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error.message).toBe(unknown.body.error.message);
  });

  it("validates the login body", async () => {
    const res = await api().post("/api/v1/auth/login").send({ email: "not-an-email", extra: 1 });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ success: false, error: { code: "VALIDATION_ERROR" } });
  });

  it("requires a valid token for protected routes", async () => {
    expect((await api().get("/api/v1/auth/me")).status).toBe(401);
    expect((await api().get("/api/v1/auth/me").set(auth("garbage"))).status).toBe(401);
  });

  it("resets a password with a single-use token", async () => {
    const forgot = await api().post("/api/v1/auth/forgot-password").send({ email: t.manager.user.email });
    expect(forgot.status).toBe(200);
    const token = forgot.body.data.resetToken;
    expect(token).toMatch(/^[a-f\d]{64}$/);

    const reset = await api().post("/api/v1/auth/reset-password").send({ token, password: "NewPassw0rd" });
    expect(reset.status).toBe(200);
    const again = await api().post("/api/v1/auth/reset-password").send({ token, password: "NewPassw0rd2" });
    expect(again.status).toBe(400);

    const login = await api().post("/api/v1/auth/login").send({ email: t.manager.user.email, password: "NewPassw0rd" });
    expect(login.status).toBe(200);

    const unknown = await api().post("/api/v1/auth/forgot-password").send({ email: "nobody@test.local" });
    expect(unknown.status).toBe(200);
    expect(unknown.body.data.resetToken).toBeUndefined();
  });

  it("changes own password", async () => {
    const res = await api()
      .post("/api/v1/auth/change-password")
      .set(auth(t.hr.token))
      .send({ currentPassword: PASSWORD, newPassword: "Changed123" });
    expect(res.status).toBe(200);
    const bad = await api()
      .post("/api/v1/auth/change-password")
      .set(auth(t.hr.token))
      .send({ currentPassword: "wrong", newPassword: "Changed456" });
    expect(bad.status).toBe(400);
  });
});
