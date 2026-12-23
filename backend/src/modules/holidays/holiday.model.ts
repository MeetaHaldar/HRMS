import { model } from "mongoose";
import { baseSchema } from "../../utils/schema";

const holidaySchema = baseSchema({
  name: { type: String, required: true, trim: true },
  date: { type: Date, required: true },
  // Number of consecutive days, starting at `date`.
  days: { type: Number, default: 1, min: 1, max: 31 },
  endDate: { type: Date, required: true },
});
holidaySchema.index({ companyId: 1, date: 1 });
holidaySchema.index({ companyId: 1, endDate: 1 });
export const Holiday = model("Holiday", holidaySchema);
