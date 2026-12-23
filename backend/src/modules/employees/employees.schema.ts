import { z } from "zod";
import { dateOnly } from "../../utils/dates";
import { listQuery } from "../../utils/pagination";
import { boolString, email, httpUrl, nonEmpty, objectId, password, searchString } from "../../utils/validators";

const phone = z.string().trim().regex(/^\+?[\d\s-]{7,20}$/, "Invalid phone number");

const fields = {
  code: z.string().trim().min(1).max(20).regex(/^[A-Za-z0-9_-]+$/, "Letters, digits, _ and - only"),
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().max(60).default(""),
  email,
  phone: phone.nullable().optional(),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]).nullable().optional(),
  dateOfBirth: dateOnly.nullable().optional(),
  joinDate: dateOnly,
  address: z.string().trim().max(300).nullable().optional(),
  photoUrl: httpUrl.nullable().optional(),
  departmentId: objectId.nullable().optional(),
  designationId: objectId.nullable().optional(),
  managerId: objectId.nullable().optional(),
  salaryTemplateId: objectId.nullable().optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
};

export const createEmployeeBody = z.strictObject({
  ...fields,
  // Optional login account created together with the employee.
  account: z.strictObject({ password, role: z.enum(["EMPLOYEE", "MANAGER", "HR"]).default("EMPLOYEE") }).optional(),
});

export const updateEmployeeBody = nonEmpty(
  z.strictObject({
    code: fields.code.optional(),
    firstName: fields.firstName.optional(),
    lastName: z.string().trim().max(60).optional(),
    email: email.optional(),
    phone: fields.phone,
    gender: fields.gender,
    dateOfBirth: fields.dateOfBirth,
    joinDate: dateOnly.optional(),
    address: fields.address,
    photoUrl: fields.photoUrl,
    departmentId: fields.departmentId,
    designationId: fields.designationId,
    managerId: fields.managerId,
    salaryTemplateId: fields.salaryTemplateId,
    status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  }),
);

/** Fields employees may change on their own profile. */
export const updateSelfBody = nonEmpty(
  z.strictObject({ phone: fields.phone, address: fields.address, photoUrl: fields.photoUrl }),
);

export const listEmployeesQuery = listQuery(["createdAt", "firstName", "code", "joinDate"], {
  search: searchString.optional(),
  departmentId: objectId.optional(),
  designationId: objectId.optional(),
  managerId: objectId.optional(),
  salaryTemplateId: objectId.optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  hasSalaryTemplate: boolString.optional(),
});

export const reportsQuery = z.strictObject({ all: boolString.optional() });
