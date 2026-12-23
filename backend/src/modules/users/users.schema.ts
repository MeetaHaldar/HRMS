import { z } from "zod";
import { listQuery } from "../../utils/pagination";
import { ROLES } from "../../utils/roles";
import { boolString, email, nonEmpty, objectId, password, searchString } from "../../utils/validators";

export const createUserBody = z.strictObject({
  name: z.string().trim().min(2).max(120),
  email,
  password,
  role: z.enum(ROLES),
  employeeId: objectId.optional(),
  // SUPER_ADMIN only: which company the user belongs to.
  companyId: objectId.optional(),
});

export const updateUserBody = nonEmpty(
  z.strictObject({
    name: z.string().trim().min(2).max(120).optional(),
    role: z.enum(ROLES).optional(),
    isActive: z.boolean().optional(),
  }),
);

export const listUsersQuery = listQuery(["createdAt", "name", "email"], {
  role: z.enum(ROLES).optional(),
  isActive: boolString.optional(),
  search: searchString.optional(),
  companyId: objectId.optional(),
});
