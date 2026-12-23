import { z } from "zod";
import type { FilterQuery, Model, PopulateOptions, SortOrder } from "mongoose";

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

/**
 * Shared list-query schema: page, pageSize (max 100), whitelisted sortBy and sortOrder,
 * plus the module's own filters. Unknown query keys are rejected.
 */
export function listQuery<F extends Record<string, z.ZodType>>(sortable: readonly [string, ...string[]], filters: F) {
  return z.strictObject({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
    sortBy: z.enum(sortable as [string, ...string[]]).default(sortable[0]),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
    ...filters,
  });
}

export interface ListOpts {
  page: number;
  pageSize: number;
  sortBy: string;
  sortOrder: "asc" | "desc";
}

export async function paginate<T>(
  model: Model<T>,
  filter: FilterQuery<T>,
  opts: ListOpts & { populate?: PopulateOptions | PopulateOptions[] | string },
) {
  const sort: Record<string, SortOrder> = { [opts.sortBy]: opts.sortOrder === "asc" ? 1 : -1, _id: 1 };
  let q = model
    .find(filter)
    .sort(sort)
    .skip((opts.page - 1) * opts.pageSize)
    .limit(opts.pageSize);
  if (opts.populate) q = q.populate(opts.populate as PopulateOptions);
  const [items, total] = await Promise.all([q.exec(), model.countDocuments(filter)]);
  const meta: PageMeta = {
    page: opts.page,
    pageSize: opts.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / opts.pageSize)),
  };
  return { data: items, meta };
}

/** Escape user input before using it inside a RegExp search. */
export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const searchRegex = (s: string) => new RegExp(escapeRegex(s), "i");
