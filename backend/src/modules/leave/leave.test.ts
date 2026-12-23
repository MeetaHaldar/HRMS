import { api, auth, createTenant, useTestDb } from "../../test/helpers";

useTestDb("leave");

describe("leave", () => {
  let t: Awaited<ReturnType<typeof createTenant>>;
  let other: Awaited<ReturnType<typeof createTenant>>;
  let typeId: string;
  beforeAll(async () => {
    t = await createTenant("Acme");
    other = await createTenant("Globex");
    const type = await api().post("/api/v1/leave/types").set(auth(t.hr.token)).send({ name: "Casual", daysPerYear: 5 });
    typeId = type.body.data.id;
  });

  const balanceOf = async (token: string) => {
    const res = await api().get("/api/v1/leave/balances?year=2027").set(auth(token));
    return res.body.data.find((b: { leaveTypeId: { id: string } }) => b.leaveTypeId.id === typeId);
  };

  it("apply -> pending balance -> manager approves -> used", async () => {
    // 2027-03-01 is a Monday: Mon..Wed = 3 working days.
    const req = await api()
      .post("/api/v1/leave/requests")
      .set(auth(t.employee.token))
      .send({ leaveTypeId: typeId, startDate: "2027-03-01", endDate: "2027-03-03", reason: "Family trip" });
    expect(req.status).toBe(201);
    expect(req.body.data).toMatchObject({ days: 3, status: "PENDING" });
    expect(await balanceOf(t.employee.token)).toMatchObject({ allocated: 5, pending: 3, used: 0, available: 2 });

    const overlap = await api()
      .post("/api/v1/leave/requests")
      .set(auth(t.employee.token))
      .send({ leaveTypeId: typeId, startDate: "2027-03-03", endDate: "2027-03-03", reason: "Overlap" });
    expect(overlap.status).toBe(409);

    const queue = await api().get("/api/v1/leave/requests?actionable=true&status=PENDING").set(auth(t.manager.token));
    expect(queue.body.data.map((r: { id: string }) => r.id)).toContain(req.body.data.id);

    const ok = await api().post(`/api/v1/leave/requests/${req.body.data.id}/approve`).set(auth(t.manager.token)).send({ note: "Enjoy" });
    expect(ok.status).toBe(200);
    expect(ok.body.data.status).toBe("APPROVED");
    expect(await balanceOf(t.employee.token)).toMatchObject({ pending: 0, used: 3, available: 2 });

    const again = await api().post(`/api/v1/leave/requests/${req.body.data.id}/reject`).set(auth(t.hr.token)).send({});
    expect(again.status).toBe(409);
  });

  it("refuses requests beyond the balance and lets employees cancel", async () => {
    const tooMuch = await api()
      .post("/api/v1/leave/requests")
      .set(auth(t.employee.token))
      .send({ leaveTypeId: typeId, startDate: "2027-04-05", endDate: "2027-04-09", reason: "Long break" });
    expect(tooMuch.status).toBe(400);

    const small = await api()
      .post("/api/v1/leave/requests")
      .set(auth(t.employee.token))
      .send({ leaveTypeId: typeId, startDate: "2027-04-05", endDate: "2027-04-05", reason: "Errand" });
    expect(small.status).toBe(201);
    const cancel = await api().post(`/api/v1/leave/requests/${small.body.data.id}/cancel`).set(auth(t.employee.token)).send({});
    expect(cancel.body.data.status).toBe("CANCELLED");
    expect((await balanceOf(t.employee.token)).pending).toBe(0);
  });

  it("validates input", async () => {
    const res = await api()
      .post("/api/v1/leave/requests")
      .set(auth(t.employee.token))
      .send({ leaveTypeId: typeId, startDate: "2027-03-05", endDate: "2027-03-01", reason: "Backwards" });
    expect(res.status).toBe(400);
    expect((await api().get("/api/v1/leave/requests?status=MAYBE").set(auth(t.employee.token))).status).toBe(400);
  });

  it("enforces who can approve and tenant isolation", async () => {
    const req = await api()
      .post("/api/v1/leave/requests")
      .set(auth(t.manager.token))
      .send({ leaveTypeId: typeId, startDate: "2027-05-03", endDate: "2027-05-03", reason: "Doctor" });
    expect(req.status).toBe(201);
    // Managers cannot approve their own request; employees cannot approve at all.
    expect((await api().post(`/api/v1/leave/requests/${req.body.data.id}/approve`).set(auth(t.manager.token)).send({})).status).toBe(403);
    expect((await api().post(`/api/v1/leave/requests/${req.body.data.id}/approve`).set(auth(t.employee.token)).send({})).status).toBe(403);
    // Employees cannot read a colleague's request.
    expect((await api().get(`/api/v1/leave/requests/${req.body.data.id}`).set(auth(t.employee.token))).status).toBe(403);
    // Another company's HR cannot see or decide it.
    expect((await api().post(`/api/v1/leave/requests/${req.body.data.id}/approve`).set(auth(other.hr.token)).send({})).status).toBe(404);
    const theirs = await api().get("/api/v1/leave/types").set(auth(other.hr.token));
    expect(theirs.body.data).toHaveLength(0);
    expect((await api().post("/api/v1/leave/types").set(auth(t.employee.token)).send({ name: "Free", daysPerYear: 99 })).status).toBe(403);
  });
});
