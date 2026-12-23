import { model, type InferSchemaType } from "mongoose";
import { baseSchema } from "../../utils/schema";

const companySchema = baseSchema(
  {
    name: { type: String, required: true, trim: true },
    subdomain: { type: String, required: true, lowercase: true, trim: true, unique: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: null },
    address: { type: String, default: null },
    city: { type: String, default: null },
    state: { type: String, default: null },
    country: { type: String, default: null },
    logoUrl: { type: String, default: null },
    timezone: { type: String, default: "UTC" },
    maxEmployees: { type: Number, default: 50, min: 1 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { tenant: false },
);

export type CompanyDoc = InferSchemaType<typeof companySchema>;
export const Company = model("Company", companySchema);
