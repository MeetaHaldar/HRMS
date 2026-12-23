import { model } from "mongoose";
import { baseSchema, ObjectId } from "../../utils/schema";

export const REQUEST_STATUS = ["PENDING", "APPROVED", "REJECTED", "CANCELLED"] as const;
export type RequestStatus = (typeof REQUEST_STATUS)[number];

const leaveTypeSchema = baseSchema({
  name: { type: String, required: true, trim: true },
  isPaid: { type: Boolean, default: true },
  // 0 = unlimited (no balance tracking), e.g. unpaid leave.
  daysPerYear: { type: Number, default: 0, min: 0, max: 366 },
  isActive: { type: Boolean, default: true },
});
leaveTypeSchema.index({ companyId: 1, name: 1 }, { unique: true });
export const LeaveType = model("LeaveType", leaveTypeSchema);

const leaveBalanceSchema = baseSchema({
  employeeId: { type: ObjectId, ref: "Employee", required: true },
  leaveTypeId: { type: ObjectId, ref: "LeaveType", required: true, index: true },
  year: { type: Number, required: true },
  allocated: { type: Number, required: true, min: 0 },
  used: { type: Number, default: 0, min: 0 },
  pending: { type: Number, default: 0, min: 0 },
});
leaveBalanceSchema.index({ companyId: 1, employeeId: 1, leaveTypeId: 1, year: 1 }, { unique: true });
export const LeaveBalance = model("LeaveBalance", leaveBalanceSchema);

const leaveRequestSchema = baseSchema({
  employeeId: { type: ObjectId, ref: "Employee", required: true },
  leaveTypeId: { type: ObjectId, ref: "LeaveType", required: true, index: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  days: { type: Number, required: true, min: 0 },
  reason: { type: String, required: true },
  status: { type: String, enum: REQUEST_STATUS, default: "PENDING" },
  decidedBy: { type: ObjectId, ref: "User", default: null },
  decidedAt: { type: Date, default: null },
  decisionNote: { type: String, default: null },
});
leaveRequestSchema.index({ companyId: 1, status: 1 });
leaveRequestSchema.index({ companyId: 1, employeeId: 1, status: 1 });
leaveRequestSchema.index({ companyId: 1, startDate: 1, endDate: 1 });
export const LeaveRequest = model("LeaveRequest", leaveRequestSchema);
