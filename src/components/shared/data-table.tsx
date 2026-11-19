import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { TableHead } from "@/components/ui/table";
import { type RawSearchParams, tableHref } from "@/lib/table";
import { cn } from "@/lib/utils";

export interface TableContext {
  basePath: string;
  searchParams: RawSearchParams;
}

/**
 * Sortable column header. Click cycles ascending -> descending -> default.
 * The column must be whitelisted in the page's `parseTableQuery({ sortable })`.
 */
export function SortHead({
  table,
  column,
  children,
  align = "left",
  className,
}: {
  table: TableContext;
  column: string;
  children: ReactNode;
  align?: "left" | "right";
  className?: string;
}) {
  const sp = table.searchParams;
  const active = sp.sort === column;
  const dir = active ? (sp.dir === "desc" ? "desc" : "asc") : null;
  const next = dir === null ? { sort: column, dir: "asc" } : dir === "asc" ? { sort: column, dir: "desc" } : { sort: null, dir: null };
  const Icon = dir === "asc" ? ArrowUp : dir === "desc" ? ArrowDown : ChevronsUpDown;

  return (
    <TableHead
      className={cn(align === "right" && "text-right", className)}
      aria-sort={dir === "asc" ? "ascending" : dir === "desc" ? "descending" : "none"}
    >
      <Link
        href={tableHref(table.basePath, sp, { ...next, page: null })}
        scroll={false}
        className={cn(
          "hover:text-foreground -mx-1.5 inline-flex items-center gap-1 rounded-md px-1.5 py-1 transition-colors",
          align === "right" && "flex-row-reverse",
          active ? "text-foreground font-semibold" : "text-muted-foreground",
        )}
      >
        {children}
        <Icon className={cn("size-3.5 transition-opacity", active ? "text-primary opacity-100" : "opacity-40")} />
      </Link>
    </TableHead>
  );
}
