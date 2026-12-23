import { model } from "mongoose";
import { baseSchema, ObjectId } from "../../utils/schema";

const planSchema = baseSchema(
  {
    title: { type: String, required: true, trim: true, unique: true },
    description: { type: String, default: "" },
    maxEmployees: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 },
    discountPercent: { type: Number, default: 0, min: 0, max: 100 },
    duration: { type: String, enum: ["MONTHLY", "YEARLY"], required: true },
    isActive: { type: Boolean, default: true },
  },
  { tenant: false },
);
export const SubscriptionPlan = model("SubscriptionPlan", planSchema);

const companySubscriptionSchema = baseSchema({
  planId: { type: ObjectId, ref: "SubscriptionPlan", required: true, index: true },
  planTitle: { type: String, required: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  amount: { type: Number, required: true, min: 0 },
  maxEmployees: { type: Number, required: true },
  status: { type: String, enum: ["ACTIVE", "CANCELLED"], default: "ACTIVE" },
});
companySubscriptionSchema.index({ companyId: 1, endDate: -1 });
export const CompanySubscription = model("CompanySubscription", companySubscriptionSchema);
