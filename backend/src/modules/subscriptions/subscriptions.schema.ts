import { z } from "zod";
import { dateOnly } from "../../utils/dates";
import { listQuery } from "../../utils/pagination";
import { boolString, nonEmpty, objectId, searchString } from "../../utils/validators";

const planFields = {
  title: z.string().trim().min(2).max(80),
  description: z.string().trim().max(1000).default(""),
  maxEmployees: z.number().int().min(1).max(100000),
  price: z.number().min(0).max(1e9),
  discountPercent: z.number().min(0).max(100).default(0),
  duration: z.enum(["MONTHLY", "YEARLY"]),
  isActive: z.boolean().default(true),
};

export const createPlanBody = z.strictObject(planFields);
export const updatePlanBody = nonEmpty(
  z.strictObject({
    title: planFields.title.optional(),
    description: z.string().trim().max(1000).optional(),
    maxEmployees: planFields.maxEmployees.optional(),
    price: planFields.price.optional(),
    discountPercent: z.number().min(0).max(100).optional(),
    duration: planFields.duration.optional(),
    isActive: z.boolean().optional(),
  }),
);
export const listPlansQuery = listQuery(["price", "createdAt", "title"], {
  duration: z.enum(["MONTHLY", "YEARLY"]).optional(),
  isActive: boolString.optional(),
});

export const assignBody = z.strictObject({
  companyId: objectId,
  planId: objectId,
  startDate: dateOnly.optional(),
});
export const listSubscriptionsQuery = listQuery(["endDate", "startDate", "createdAt"], {
  companyId: objectId.optional(),
  active: boolString.optional(),
  search: searchString.optional(),
});
export const historyQuery = listQuery(["startDate", "endDate"], {});
