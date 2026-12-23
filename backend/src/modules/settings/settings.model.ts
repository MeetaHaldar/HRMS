import { model, type InferSchemaType } from "mongoose";
import { baseSchema, ObjectId } from "../../utils/schema";

const settingsSchema = baseSchema({
  workShift: {
    startTime: { type: String, default: "09:00" },
    endTime: { type: String, default: "18:00" },
    graceMinutes: { type: Number, default: 15 },
    // 0 = Sunday ... 6 = Saturday
    workingDays: { type: [Number], default: [1, 2, 3, 4, 5] },
  },
  wfh: {
    allowedDaysPerMonth: { type: Number, default: 4 },
    carryForward: { type: Boolean, default: false },
  },
  regularization: {
    allowedPerMonth: { type: Number, default: 3 },
  },
  paySchedule: {
    frequency: { type: String, enum: ["MONTHLY"], default: "MONTHLY" },
    payDay: { type: String, enum: ["LAST_WORKING_DAY", "FIRST_DAY"], default: "LAST_WORKING_DAY" },
    firstPayMonth: { type: Number, default: null },
    firstPayYear: { type: Number, default: null },
  },
  tax: {
    pan: { type: String, default: null },
    tan: { type: String, default: null },
    tdsCircleCode: { type: String, default: null },
    paymentFrequency: { type: String, enum: ["MONTHLY"], default: "MONTHLY" },
    deductorType: { type: String, enum: ["EMPLOYEE", "NON_EMPLOYEE", null], default: null },
    deductorEmployeeId: { type: ObjectId, ref: "Employee", default: null },
    deductorName: { type: String, default: null },
    deductorFatherName: { type: String, default: null },
  },
});
// One settings document per company: make the base companyId index unique.
settingsSchema.path("companyId").unique(true);

export type SettingsDoc = InferSchemaType<typeof settingsSchema>;
export const CompanySettings = model("CompanySettings", settingsSchema);
