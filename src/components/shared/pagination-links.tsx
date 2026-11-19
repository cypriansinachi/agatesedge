import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { type RawSearchParams, tableHref } from "@/lib/table";
import { cn } from "@/lib/utils";
import { PageSizeSelect } from "./table-toolbar";

/** Page numbers to show: first, last and a window around the current page. */
function pageWindow(page: number, totalPages: number): Array<number | "gap"> {
  const pages = new Set([1, totalPages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= totalPages));
  const sorted = [...pages].sort((a, b) => a - b);
  const out: Array<number | "gap"> = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("gap");
    out.push(p);
  });
  return out;
}

const cell = "inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded-md border px-2 text-sm tabular-nums transition-colors";

/** Server-rendered pagination that preserves the current query string. */
export function PaginationLinks({
  page,
  pageSize,
  total,
  basePath,
  searchParams,
  showPageSize = false,
}: {
  page: number;
  pageSize: number;
  total: number;
  basePath: string;
  searchParams: RawSearchParams;
  /** Show a rows-per-page selector (the page must read `pageSize` via parseTableQuery). */
  showPageSize?: boolean;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (total === 0 || (totalPages <= 1 && !showPageSize)) return null;

  const hrefFor = (p: number) => tableHref(basePath, searchParams, { page: p > 1 ? String(p) : null });
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);

  const arrow = (target: number, label: string, icon: React.ReactNode, enabled: boolean) =>
    enabled ? (
      <Link href={hrefFor(target)} aria-label={label} className={cn(cell, "hover:bg-muted")}>
        {icon}
      </Link>
    ) : (
      <span aria-disabled className={cn(cell, "text-muted-foreground/50")}>
        {icon}
      </span>
    );

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
      <p className="text-muted-foreground text-sm tabular-nums">
        Showing {from}–{to} of {total}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        {showPageSize && <PageSizeSelect pageSize={pageSize} />}
        {totalPages > 1 && (
          <nav aria-label="Pagination" className="flex items-center gap-1">
            {arrow(page - 1, "Previous page", <ChevronLeft className="size-4" />, page > 1)}
            {pageWindow(page, totalPages).map((p, i) =>
              p === "gap" ? (
                <span key={`gap-${i}`} className="text-muted-foreground px-1">
                  …
                </span>
              ) : (
                <Link
                  key={p}
                  href={hrefFor(p)}
                  aria-current={p === page ? "page" : undefined}
                  className={cn(cell, p === page ? "bg-primary text-primary-foreground border-primary" : "hover:bg-muted")}
                >
                  {p}
                </Link>
              ),
            )}
            {arrow(page + 1, "Next page", <ChevronRight className="size-4" />, page < totalPages)}
          </nav>
        )}
      </div>
    </div>
  );
}
