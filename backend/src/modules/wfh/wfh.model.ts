import { model } from "mongoose";
import { baseSchema, ObjectId } from "../../utils/schema";
import { REQUEST_STATUS } from "../leave/leave.model";

const wfhRequestSchema = baseSchema({
  employeeId: { type: ObjectId, ref: "Employee", required: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  days: { type: Number, required: true, min: 0 },
  reason: { type: String, required: true },
  status: { type: String, enum: REQUEST_STATUS, default: "PENDING" },
  decidedBy: { type: ObjectId, ref: "User", default: null },
  decidedAt: { type: Date, default: null },
  decisionNote: { type: String, default: null },
});
wfhRequestSchema.index({ companyId: 1, status: 1 });
wfhRequestSchema.index({ companyId: 1, employeeId: 1, status: 1 });
wfhRequestSchema.index({ companyId: 1, startDate: 1, endDate: 1 });
export const WfhRequest = model("WfhRequest", wfhRequestSchema);
