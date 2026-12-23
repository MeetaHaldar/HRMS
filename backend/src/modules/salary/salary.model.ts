import { model } from "mongoose";
import { baseSchema, ObjectId } from "../../utils/schema";

export const COMPONENT_KINDS = ["EARNING", "DEDUCTION", "BENEFIT", "REIMBURSEMENT"] as const;
export const CALCULATION_TYPES = ["FIXED", "PERCENT_OF_CTC", "PERCENT_OF_BASIC"] as const;

const componentSchema = baseSchema({
  kind: { type: String, enum: COMPONENT_KINDS, required: true },
  name: { type: String, required: true, trim: true },
  code: { type: String, required: true, trim: true, uppercase: true },
  nameInPayslip: { type: String, default: null },
  // Free-text sub type, e.g. "Basic", "HRA", "PF", "Fuel".
  category: { type: String, default: null },
  calculationType: { type: String, enum: CALCULATION_TYPES, default: "FIXED" },
  // Monthly amount for FIXED, percentage for PERCENT_*.
  value: { type: Number, required: true, min: 0 },
  isBasic: { type: Boolean, default: false },
  showInPayslip: { type: Boolean, default: true },
  employerContribution: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true },
});
componentSchema.index({ companyId: 1, kind: 1, code: 1 }, { unique: true });
export const SalaryComponent = model("SalaryComponent", componentSchema);

const templateSchema = baseSchema({
  name: { type: String, required: true, trim: true },
  description: { type: String, default: "" },
  annualCtc: { type: Number, required: true, min: 0 },
  componentIds: [{ type: ObjectId, ref: "SalaryComponent" }],
  isActive: { type: Boolean, default: true },
});
templateSchema.index({ companyId: 1, name: 1 }, { unique: true });
export const SalaryTemplate = model("SalaryTemplate", templateSchema);
