import { model, Schema } from "mongoose";
import { baseSchema, ObjectId } from "../../utils/schema";

const line = new Schema(
  { componentId: { type: ObjectId, ref: "SalaryComponent" }, name: String, amount: Number },
  { _id: false },
);

const payslipSchema = baseSchema({
  employeeId: { type: ObjectId, ref: "Employee", required: true },
  year: { type: Number, required: true },
  month: { type: Number, required: true, min: 1, max: 12 },
  templateId: { type: ObjectId, ref: "SalaryTemplate", default: null },
  templateName: { type: String, default: null },
  annualCtc: { type: Number, required: true },
  monthlyCtc: { type: Number, required: true },
  daysInMonth: { type: Number, required: true },
  lopDays: { type: Number, default: 0 },
  earnings: [line],
  deductions: [line],
  benefits: [line],
  reimbursements: [line],
  grossEarnings: { type: Number, required: true },
  totalDeductions: { type: Number, required: true },
  totalReimbursements: { type: Number, required: true },
  lopDeduction: { type: Number, default: 0 },
  netPay: { type: Number, required: true },
  status: { type: String, enum: ["GENERATED", "PAID"], default: "GENERATED" },
});
payslipSchema.index({ companyId: 1, employeeId: 1, year: 1, month: 1 }, { unique: true });
payslipSchema.index({ companyId: 1, year: 1, month: 1 });
export const Payslip = model("Payslip", payslipSchema);
