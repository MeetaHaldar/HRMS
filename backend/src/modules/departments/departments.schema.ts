import { z } from "zod";
import { listQuery } from "../../utils/pagination";
import { nonEmpty, objectId, searchString } from "../../utils/validators";

const code = z.string().trim().min(1).max(20).regex(/^[A-Za-z0-9_-]+$/, "Letters, digits, _ and - only");

export const createDepartmentBody = z.strictObject({
  name: z.string().trim().min(2).max(100),
  code,
  description: z.string().trim().max(500).default(""),
});
export const updateDepartmentBody = nonEmpty(
  z.strictObject({
    name: z.string().trim().min(2).max(100).optional(),
    code: code.optional(),
    description: z.string().trim().max(500).optional(),
  }),
);
export const listDepartmentsQuery = listQuery(["name", "code", "createdAt"], { search: searchString.optional() });

export const createDesignationBody = z.strictObject({
  name: z.string().trim().min(2).max(100),
  code,
  departmentId: objectId.nullable().optional(),
});
export const updateDesignationBody = nonEmpty(
  z.strictObject({
    name: z.string().trim().min(2).max(100).optional(),
    code: code.optional(),
    departmentId: objectId.nullable().optional(),
  }),
);
export const listDesignationsQuery = listQuery(["name", "code", "createdAt"], {
  search: searchString.optional(),
  departmentId: objectId.optional(),
});
