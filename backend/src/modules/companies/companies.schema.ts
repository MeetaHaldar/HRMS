import { z } from "zod";
import { isValidTimeZone } from "../../utils/dates";
import { listQuery } from "../../utils/pagination";
import { boolString, email, httpUrl, nonEmpty, password, searchString } from "../../utils/validators";

const profileFields = {
  name: z.string().trim().min(2).max(120),
  email,
  phone: z.string().trim().max(30).nullable().optional(),
  address: z.string().trim().max(300).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  state: z.string().trim().max(100).nullable().optional(),
  country: z.string().trim().max(100).nullable().optional(),
  logoUrl: httpUrl.nullable().optional(),
  timezone: z.string().refine(isValidTimeZone, "Invalid IANA time zone").optional(),
};

export const createCompanyBody = z.strictObject({
  ...profileFields,
  subdomain: z.string().trim().toLowerCase().regex(/^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])?$/, "Invalid subdomain"),
  maxEmployees: z.number().int().min(1).max(100000).default(50),
  admin: z.strictObject({ name: z.string().trim().min(2).max(120), email, password }),
});

export const updateCompanyBody = nonEmpty(
  z.strictObject({
    ...z.object(profileFields).partial().shape,
    maxEmployees: z.number().int().min(1).max(100000).optional(),
    isActive: z.boolean().optional(),
  }),
);

export const updateMyCompanyBody = nonEmpty(z.object(profileFields).partial().strict());

export const listCompaniesQuery = listQuery(["createdAt", "name"], {
  search: searchString.optional(),
  isActive: boolString.optional(),
});
