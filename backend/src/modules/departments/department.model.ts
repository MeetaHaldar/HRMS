import { model } from "mongoose";
import { baseSchema, ObjectId } from "../../utils/schema";

const departmentSchema = baseSchema({
  name: { type: String, required: true, trim: true },
  code: { type: String, required: true, trim: true, uppercase: true },
  description: { type: String, default: "" },
});
departmentSchema.index({ companyId: 1, code: 1 }, { unique: true });
departmentSchema.index({ companyId: 1, name: 1 }, { unique: true });
export const Department = model("Department", departmentSchema);

const designationSchema = baseSchema({
  name: { type: String, required: true, trim: true },
  code: { type: String, required: true, trim: true, uppercase: true },
  departmentId: { type: ObjectId, ref: "Department", default: null, index: true },
});
designationSchema.index({ companyId: 1, code: 1 }, { unique: true });
export const Designation = model("Designation", designationSchema);
