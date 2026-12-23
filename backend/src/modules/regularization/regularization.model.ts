import { model } from "mongoose";
import { baseSchema, ObjectId } from "../../utils/schema";
import { REQUEST_STATUS } from "../leave/leave.model";

const regularizationSchema = baseSchema({
  employeeId: { type: ObjectId, ref: "Employee", required: true },
  date: { type: Date, required: true },
  reason: { type: String, required: true },
  status: { type: String, enum: REQUEST_STATUS, default: "PENDING" },
  decidedBy: { type: ObjectId, ref: "User", default: null },
  decidedAt: { type: Date, default: null },
  decisionNote: { type: String, default: null },
});
regularizationSchema.index({ companyId: 1, status: 1 });
regularizationSchema.index({ companyId: 1, employeeId: 1, date: 1 });
export const RegularizationRequest = model("RegularizationRequest", regularizationSchema);
