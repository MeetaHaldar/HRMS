import { model } from "mongoose";
import { baseSchema, ObjectId } from "../../utils/schema";

const attendanceSchema = baseSchema({
  employeeId: { type: ObjectId, ref: "Employee", required: true },
  // Calendar day in the company time zone, stored as UTC midnight.
  date: { type: Date, required: true },
  checkIn: { type: Date, default: null },
  checkOut: { type: Date, default: null },
  status: { type: String, enum: ["PRESENT", "LATE"], required: true },
  workMinutes: { type: Number, default: 0 },
  regularized: { type: Boolean, default: false },
});
attendanceSchema.index({ companyId: 1, employeeId: 1, date: 1 }, { unique: true });
attendanceSchema.index({ companyId: 1, date: 1, status: 1 });
export const Attendance = model("Attendance", attendanceSchema);
