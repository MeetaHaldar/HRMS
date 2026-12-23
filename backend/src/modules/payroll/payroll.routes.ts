import { defineRoutes } from "../../utils/route";
import { ADMIN, STAFF } from "../../utils/roles";
import { idParams } from "../../utils/validators";
import * as c from "./payroll.controller";
import * as s from "./payroll.schema";

const r = defineRoutes("/payroll", "Payroll");
r.post("/payslips/generate", { summary: "Generate (or regenerate) payslips for a month", roles: ADMIN, body: s.generateBody, status: 200 }, c.generate);
r.post("/payslips/mark-paid", { summary: "Mark a month's payslips as paid", roles: ADMIN, body: s.markPaidBody, status: 200 }, c.markPaid);
r.get("/payslips", { summary: "List payslips (HR: all, others: own)", roles: STAFF, query: s.listPayslipsQuery }, c.list);
r.get("/payslips/:id", { summary: "Get a payslip", roles: STAFF, params: idParams }, c.get);
r.get("/summary", { summary: "Monthly payroll totals for a year", roles: ADMIN, query: s.summaryQuery }, c.summary);

export default r;
