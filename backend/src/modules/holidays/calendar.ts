import { dayString, eachDay } from "../../utils/dates";
import { getSettings } from "../settings/settings.service";
import { Holiday } from "./holiday.model";

/** Set of "YYYY-MM-DD" holiday days overlapping [start, end]. */
export async function holidayDays(companyId: string, start: Date, end: Date) {
  const rows = await Holiday.find({ companyId, date: { $lte: end }, endDate: { $gte: start } }).lean();
  const days = new Set<string>();
  for (const h of rows) for (const d of eachDay(h.date, h.endDate)) days.add(dayString(d));
  return days;
}

/** Working days (company working weekdays, minus holidays) in [start, end], inclusive. */
export async function workingDays(companyId: string, start: Date, end: Date) {
  const [settings, holidays] = await Promise.all([getSettings(companyId), holidayDays(companyId, start, end)]);
  const weekdays = new Set(settings.workShift?.workingDays ?? [1, 2, 3, 4, 5]);
  const days: Date[] = [];
  for (const d of eachDay(start, end)) {
    if (weekdays.has(d.getUTCDay()) && !holidays.has(dayString(d))) days.push(d);
  }
  return { days, holidays, weekdays };
}

export async function countWorkingDays(companyId: string, start: Date, end: Date) {
  return (await workingDays(companyId, start, end)).days.length;
}
