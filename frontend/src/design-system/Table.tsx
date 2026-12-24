import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "./cn";
import { EmptyState, ErrorState } from "./EmptyState";
import { Skeleton } from "./Skeleton";

export interface Column<T> {
  key: string;
  header: ReactNode;
  render: (row: T) => ReactNode;
  /** Field name sent to the API when sorting by this column. */
  sortKey?: string;
  className?: string;
  /** Hide on the stacked mobile layout (secondary columns). */
  hideOnMobile?: boolean;
  /** Use as the card title on the stacked mobile layout. */
  primary?: boolean;
}

export interface SortState {
  sortBy: string;
  sortOrder: "asc" | "desc";
}

interface TableProps<T> {
  /** Accessible name of the table (rendered as a visually hidden caption). */
  caption: string;
  columns: Column<T>[];
  rows: T[] | undefined;
  rowKey: (row: T) => string;
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  empty?: ReactNode;
  sort?: SortState;
  onSortChange?: (s: SortState) => void;
}

/**
 * Data table. At widths below 640px, rows render as stacked cards so nothing
 * scrolls sideways on phones. Sortable headers are buttons with aria-sort.
 */
export function Table<T>({ caption, columns, rows, rowKey, loading, error, onRetry, empty, sort, onSortChange }: TableProps<T>) {
  if (error) return <ErrorState error={error} onRetry={onRetry} />;

  const toggle = (key: string) =>
    onSortChange?.({ sortBy: key, sortOrder: sort?.sortBy === key && sort.sortOrder === "asc" ? "desc" : "asc" });

  const showSkeleton = loading && !rows?.length;
  if (!showSkeleton && rows && rows.length === 0) return <>{empty ?? <EmptyState title="Nothing here yet" />}</>;

  const primaryCol = columns.find((c) => c.primary) ?? columns[0];

  return (
    <div className={cn("relative", loading && rows?.length ? "opacity-60" : undefined)} aria-busy={loading || undefined}>
      {/* Desktop / tablet */}
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-border bg-surface-2/60">
              {columns.map((c) => {
                const active = sort?.sortBy === c.sortKey;
                const ariaSort = c.sortKey ? (active ? (sort?.sortOrder === "asc" ? "ascending" : "descending") : "none") : undefined;
                return (
                  <th key={c.key} scope="col" aria-sort={ariaSort} className={cn("px-4 py-2.5 font-medium text-fg-muted", c.className)}>
                    {c.sortKey && onSortChange ? (
                      <button type="button" onClick={() => toggle(c.sortKey as string)} className="inline-flex items-center gap-1 rounded hover:text-fg focus-ring">
                        {c.header}
                        {active ? (
                          sort?.sortOrder === "asc" ? <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" /> : <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ArrowUpDown className="h-3.5 w-3.5 opacity-50" aria-hidden="true" />
                        )}
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {showSkeleton
              ? Array.from({ length: 5 }, (_, i) => (
                  <tr key={i} className="border-b border-border last:border-0">
                    {columns.map((c) => (
                      <td key={c.key} className="px-4 py-3">
                        <Skeleton className="h-4 w-full max-w-[10rem]" />
                      </td>
                    ))}
                  </tr>
                ))
              : rows?.map((row) => (
                  <tr key={rowKey(row)} className="border-b border-border last:border-0 hover:bg-surface-2/50">
                    {columns.map((c) => (
                      <td key={c.key} className={cn("px-4 py-3 align-middle text-fg", c.className)}>
                        {c.render(row)}
                      </td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>

      {/* Mobile: stacked cards */}
      <ul className="divide-y divide-border sm:hidden" aria-label={caption}>
        {showSkeleton
          ? Array.from({ length: 4 }, (_, i) => (
              <li key={i} className="space-y-2 p-4">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-3/4" />
              </li>
            ))
          : rows?.map((row) => (
              <li key={rowKey(row)} className="p-4">
                <div className="mb-2 font-medium text-fg">{primaryCol.render(row)}</div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                  {columns
                    .filter((c) => c !== primaryCol && !c.hideOnMobile)
                    .map((c) => (
                      <div key={c.key} className="contents">
                        <dt className="text-fg-muted">{c.header}</dt>
                        <dd className="min-w-0 text-fg">{c.render(row)}</dd>
                      </div>
                    ))}
                </dl>
              </li>
            ))}
      </ul>
    </div>
  );
}
