import { z } from "zod";
import { minutesOf, timeOfDay } from "../../utils/dates";
import { nonEmpty, objectId } from "../../utils/validators";

export const workShiftBody = z
  .strictObject({
    startTime: timeOfDay,
    endTime: timeOfDay,
    graceMinutes: z.number().int().min(0).max(240),
    workingDays: z.array(z.number().int().min(0).max(6)).min(1).max(7).refine((d) => new Set(d).size === d.length, "Duplicate days"),
  })
  .refine((v) => minutesOf(v.endTime) > minutesOf(v.startTime), { message: "endTime must be after startTime", path: ["endTime"] });

export const wfhBody = z.strictObject({
  allowedDaysPerMonth: z.number().int().min(0).max(31),
  carryForward: z.boolean(),
});

export const regularizationBody = z.strictObject({ allowedPerMonth: z.number().int().min(0).max(31) });

export const payScheduleBody = z.strictObject({
  payDay: z.enum(["LAST_WORKING_DAY", "FIRST_DAY"]),
  firstPayMonth: z.number().int().min(1).max(12),
  firstPayYear: z.number().int().min(2000).max(2100),
});

export const taxBody = nonEmpty(
  z.strictObject({
    pan: z.string().trim().toUpperCase().regex(/^[A-Z]{5}\d{4}[A-Z]$/, "Invalid PAN").nullable().optional(),
    tan: z.string().trim().toUpperCase().regex(/^[A-Z]{4}\d{5}[A-Z]$/, "Invalid TAN").nullable().optional(),
    tdsCircleCode: z.string().trim().max(20).nullable().optional(),
    deductorType: z.enum(["EMPLOYEE", "NON_EMPLOYEE"]).nullable().optional(),
    deductorEmployeeId: objectId.nullable().optional(),
    deductorName: z.string().trim().max(120).nullable().optional(),
    deductorFatherName: z.string().trim().max(120).nullable().optional(),
  }),
);
