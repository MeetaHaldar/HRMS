import { Attendance } from "../attendance/attendance.model";
import { Employee } from "../employees/employee.model";
import { eachDay } from "../../utils/dates";
import { api, auth, createTenant, useTestDb } from "../../test/helpers";

useTestDb("payroll");

describe("payroll", () => {
  let t: Awaited<ReturnType<typeof createTenant>>;
  let other: Awaited<ReturnType<typeof createTenant>>;
  beforeAll(async () => {
    t = await createTenant("Acme");
    other = await createTenant("Globex");
    const comp = await api()
      .post("/api/v1/salary/components")
      .set(auth(t.hr.token))
      .send({ kind: "EARNING", name: "Basic", code: "BASIC", calculationType: "PERCENT_OF_CTC", value: 100, isBasic: true });
    const tpl = await api()
      .post("/api/v1/salary/templates")
      .set(auth(t.hr.token))
      .send({ name: "Flat", annualCtc: 240000, componentIds: [comp.body.data.id] });
    await Employee.updateMany({ companyId: t.company._id }, { salaryTemplateId: tpl.body.data.id });

    // Employee attends every weekday of March 2027 except one; the manager attends none.
    const days = [...eachDay(new Date("2027-03-01"), new Date("2027-03-31"))].filter((d) => d.getUTCDay() >= 1 && d.getUTCDay() <= 5);
    await Attendance.insertMany(
      days.slice(1).map((date) => ({ companyId: t.company._id, employeeId: t.employee.employee._id, date, checkIn: date, status: "PRESENT" })),
    );
  });

  it("generates payslips with loss-of-pay and employees read their own", async () => {
    const gen = await api().post("/api/v1/payroll/payslips/generate").set(auth(t.hr.token)).send({ month: "2027-03" });
    expect(gen.status).toBe(200);
    expect(gen.body.data.generated).toBe(2);

    const mine = await api().get("/api/v1/payroll/payslips?month=2027-03").set(auth(t.employee.token));
    expect(mine.body.data).toHaveLength(1);
    const slip = mine.body.data[0];
    // 23 working days in March 2027, 1 day LOP at 20000/23.
    expect(slip).toMatchObject({ grossEarnings: 20000, lopDays: 1, lopDeduction: 869.57, netPay: 19130.43 });

    const detail = await api().get(`/api/v1/payroll/payslips/${slip.id}`).set(auth(t.employee.token));
    expect(detail.status).toBe(200);
    expect(detail.body.data.company.name).toBeTruthy();

    const again = await api().post("/api/v1/payroll/payslips/generate").set(auth(t.hr.token)).send({ month: "2027-03" });
    expect(again.body.data.skipped).toHaveLength(2);

    expect((await api().post("/api/v1/payroll/payslips/mark-paid").set(auth(t.hr.token)).send({ month: "2027-03" })).body.data.updated).toBe(2);
    const summary = await api().get("/api/v1/payroll/summary?year=2027").set(auth(t.hr.token));
    expect(summary.body.data[2].payslips).toBe(2);
  });

  it("validates input", async () => {
    expect((await api().post("/api/v1/payroll/payslips/generate").set(auth(t.hr.token)).send({ month: "March" })).status).toBe(400);
  });

  it("hides other people's payslips, including from managers and other tenants", async () => {
    const all = await api().get("/api/v1/payroll/payslips?month=2027-03").set(auth(t.hr.token));
    const employeeSlip = all.body.data.find((p: { employeeId: { id: string } }) => p.employeeId.id === String(t.employee.employee._id));
    expect((await api().get(`/api/v1/payroll/payslips/${employeeSlip.id}`).set(auth(t.manager.token))).status).toBe(403);
    expect((await api().get(`/api/v1/payroll/payslips/${employeeSlip.id}`).set(auth(other.hr.token))).status).toBe(404);
    expect((await api().post("/api/v1/payroll/payslips/generate").set(auth(t.manager.token)).send({ month: "2027-03" })).status).toBe(403);
  });
});
