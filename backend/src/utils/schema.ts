import { Schema } from "mongoose";

const toJSON = {
  virtuals: true,
  versionKey: false,
  transform(_doc: unknown, ret: Record<string, unknown>) {
    delete ret._id;
    delete ret.passwordHash;
    delete ret.tokenHash;
    return ret;
  },
};

const options = { timestamps: true as const, toJSON, toObject: toJSON };

const audit = {
  createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
};

const tenant = {
  companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true as const, index: true },
};

/**
 * Base schema for persisted entities: timestamps (createdAt, updatedAt) and audit
 * fields (createdBy, updatedBy). Tenant-owned data also gets an indexed companyId.
 */
export function baseSchema<D extends object>(definition: D, opts?: { tenant?: true }): Schema<
  InferDef<typeof tenant & D & typeof audit>
>;
export function baseSchema<D extends object>(definition: D, opts: { tenant: false }): Schema<InferDef<D & typeof audit>>;
export function baseSchema(definition: object, opts: { tenant?: boolean } = {}) {
  const def = opts.tenant === false ? { ...definition, ...audit } : { ...tenant, ...definition, ...audit };
  return new Schema(def, options);
}

// Infer the raw document type from a definition the same way `new Schema({...})` does.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type InferDef<T> = import("mongoose").InferRawDocType<T> & { createdAt: Date; updatedAt: Date };

export const { ObjectId } = Schema.Types;
