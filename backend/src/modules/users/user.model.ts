import { model, type InferSchemaType } from "mongoose";
import { baseSchema, ObjectId } from "../../utils/schema";
import { ROLES } from "../../utils/roles";

const userSchema = baseSchema(
  {
    // Null only for SUPER_ADMIN (platform-level account).
    companyId: { type: ObjectId, ref: "Company", default: null, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, unique: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, required: true },
    employeeId: { type: ObjectId, ref: "Employee", default: null },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },
  },
  { tenant: false },
);
userSchema.index({ employeeId: 1 }, { unique: true, partialFilterExpression: { employeeId: { $type: "objectId" } } });
userSchema.index({ companyId: 1, role: 1 });

export type UserDoc = InferSchemaType<typeof userSchema>;
export const User = model("User", userSchema);
