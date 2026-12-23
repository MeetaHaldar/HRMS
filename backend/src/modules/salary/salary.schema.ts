import { z } from "zod";
import { listQuery } from "../../utils/pagination";
import { boolString, nonEmpty, objectId, searchString } from "../../utils/validators";
import { CALCULATION_TYPES, COMPONENT_KINDS } from "./salary.model";

const componentFields = {
  kind: z.enum(COMPONENT_KINDS),
  name: z.string().trim().min(2).max(80),
  code: z.string().trim().min(1).max(20).regex(/^[A-Za-z0-9_-]+$/, "Letters, digits, _ and - only"),
  nameInPayslip: z.string().trim().max(80).nullable().optional(),
  category: z.string().trim().max(60).nullable().optional(),
  calculationType: z.enum(CALCULATION_TYPES).default("FIXED"),
  value: z.number().min(0).max(1e9),
  isBasic: z.boolean().default(false),
  showInPayslip: z.boolean().default(true),
  employerContribution: z.boolean().default(false),
  isActive: z.boolean().default(true),
};

const percentCap = (v: { calculationType?: string; value?: number }) =>
  !v.calculationType || v.calculationType === "FIXED" || v.value === undefined || v.value <= 100;

export const createComponentBody = z
  .strictObject(componentFields)
  .refine(percentCap, { message: "Percentage cannot exceed 100", path: ["value"] })
  .refine((v) => !v.isBasic || (v.kind === "EARNING" && v.calculationType !== "PERCENT_OF_BASIC"), {
    message: "Basic must be an earning calculated as fixed or % of CTC",
    path: ["isBasic"],
  });

export const updateComponentBody = nonEmpty(
  z.strictObject({
    name: componentFields.name.optional(),
    code: componentFields.code.optional(),
    nameInPayslip: componentFields.nameInPayslip,
    category: componentFields.category,
    calculationType: z.enum(CALCULATION_TYPES).optional(),
    value: componentFields.value.optional(),
    showInPayslip: z.boolean().optional(),
    employerContribution: z.boolean().optional(),
    isActive: z.boolean().optional(),
  }),
).refine(percentCap, { message: "Percentage cannot exceed 100", path: ["value"] });

export const listComponentsQuery = listQuery(["name", "code", "createdAt"], {
  kind: z.enum(COMPONENT_KINDS).optional(),
  isActive: boolString.optional(),
  search: searchString.optional(),
});

export const createTemplateBody = z.strictObject({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).default(""),
  annualCtc: z.number().min(0).max(1e10),
  componentIds: z.array(objectId).max(100).default([]),
});
export const updateTemplateBody = nonEmpty(
  z.strictObject({
    name: z.string().trim().min(2).max(80).optional(),
    description: z.string().trim().max(500).optional(),
    annualCtc: z.number().min(0).max(1e10).optional(),
    componentIds: z.array(objectId).max(100).optional(),
    isActive: z.boolean().optional(),
  }),
);
export const listTemplatesQuery = listQuery(["name", "annualCtc", "createdAt"], {
  search: searchString.optional(),
  isActive: boolString.optional(),
});
