import { z } from "zod";
import { Types } from "mongoose";

export const objectId = z
  .string()
  .refine((v) => /^[a-f\d]{24}$/i.test(v) && Types.ObjectId.isValid(v), "Invalid id");

export const idParams = z.strictObject({ id: objectId });

/** For action endpoints (approve, cancel, ...) that take no input. */
export const emptyBody = z.strictObject({});

export const boolString = z.enum(["true", "false"]).transform((v) => v === "true");

export const searchString = z.string().trim().min(1).max(100);

export const email = z.string().trim().toLowerCase().pipe(z.email().max(254));

/** At least 8 chars, one letter and one digit. */
export const password = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128)
  .regex(/[A-Za-z]/, "Password must contain a letter")
  .regex(/\d/, "Password must contain a number");

export const httpUrl = z.url({ protocol: /^https?$/ }).max(2048);

/** Rejects an empty update object. */
export const nonEmpty = <T extends z.ZodType>(s: T) =>
  s.refine((v) => Object.keys(v as object).length > 0, "At least one field is required");
