import { useState } from "react";
import type { ListParams, Paged, PageMeta } from "./api";
import { useAsync, useDebounced } from "./hooks";

/**
 * Paged list state: page, sort, filters (search is debounced) and the request.
 * Changing a filter resets to page 1.
 */
export function useList<T, F extends Record<string, unknown>, M = PageMeta>(
  fetcher: (p: ListParams & F) => Promise<Paged<T, M>>,
  initial: { filters: F; sortBy?: string; sortOrder?: "asc" | "desc"; pageSize?: number },
) {
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState({ sortBy: initial.sortBy ?? "createdAt", sortOrder: initial.sortOrder ?? ("desc" as "asc" | "desc") });
  const [filters, setFiltersState] = useState<F>(initial.filters);
  const debounced = useDebounced(filters, 300);

  const result = useAsync(
    () => fetcher({ page, pageSize: initial.pageSize ?? 20, ...sort, ...debounced }),
    [page, sort.sortBy, sort.sortOrder, JSON.stringify(debounced)],
  );

  const setFilter = <K extends keyof F>(key: K, value: F[K]) => {
    setFiltersState((f) => ({ ...f, [key]: value }));
    setPage(1);
  };

  return {
    ...result,
    rows: result.data?.data,
    meta: result.data?.meta,
    page,
    setPage,
    sort,
    setSort: (s: typeof sort) => {
      setSort(s);
      setPage(1);
    },
    filters,
    setFilter,
  };
}
