import { model, type InferSchemaType } from "mongoose";
import { baseSchema, ObjectId } from "../../utils/schema";

const employeeSchema = baseSchema({
  code: { type: String, required: true, trim: true, uppercase: true },
  firstName: { type: String, required: true, trim: true },
  lastName: { type: String, default: "", trim: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  phone: { type: String, default: null },
  gender: { type: String, enum: ["MALE", "FEMALE", "OTHER"], default: null },
  dateOfBirth: { type: Date, default: null },
  joinDate: { type: Date, required: true },
  address: { type: String, default: null },
  photoUrl: { type: String, default: null },
  departmentId: { type: ObjectId, ref: "Department", default: null },
  designationId: { type: ObjectId, ref: "Designation", default: null },
  managerId: { type: ObjectId, ref: "Employee", default: null },
  salaryTemplateId: { type: ObjectId, ref: "SalaryTemplate", default: null },
  userId: { type: ObjectId, ref: "User", default: null },
  status: { type: String, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE" },
  // Soft delete: deleted employees are hidden from every query.
  deletedAt: { type: Date, default: null },
});
employeeSchema.index({ companyId: 1, code: 1 }, { unique: true });
employeeSchema.index({ companyId: 1, email: 1 }, { unique: true });
employeeSchema.index({ companyId: 1, deletedAt: 1, status: 1 });
employeeSchema.index({ companyId: 1, departmentId: 1 });
employeeSchema.index({ companyId: 1, designationId: 1 });
employeeSchema.index({ companyId: 1, managerId: 1 });
employeeSchema.index({ companyId: 1, salaryTemplateId: 1 });
employeeSchema.virtual("fullName").get(function (this: { firstName: string; lastName?: string | null }) {
  return [this.firstName, this.lastName].filter(Boolean).join(" ");
});

export type EmployeeDoc = InferSchemaType<typeof employeeSchema>;
export const Employee = model("Employee", employeeSchema);

const NOT_DELETED = { deletedAt: null };
export const activeEmployees = (companyId: string) => ({ companyId, ...NOT_DELETED });
