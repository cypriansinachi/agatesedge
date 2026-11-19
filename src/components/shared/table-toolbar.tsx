"use client";

import { Download, Loader2, Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PAGE_SIZES } from "@/lib/table";
import { cn } from "@/lib/utils";
import { NativeSelect } from "./form-field";

function useQueryUpdater() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    next.delete("page");
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };
  return { params, update, pending };
}

/**
 * Toolbar above a data table: live search (debounced, kept in `?q=`),
 * optional filter controls (children) and CSV export of the current view.
 */
export function TableToolbar({
  searchPlaceholder = "Search…",
  search = true,
  exportResource,
  children,
  className,
}: {
  searchPlaceholder?: string;
  search?: boolean;
  /** Resource key handled by /api/export/[resource]; current filters and sort are forwarded. */
  exportResource?: string;
  children?: ReactNode;
  className?: string;
}) {
  const { params, update, pending } = useQueryUpdater();
  const urlQ = params.get("q") ?? "";
  const [value, setValue] = useState(urlQ);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Keep the box in sync when the URL changes elsewhere (back button, tab links).
  const [syncedQ, setSyncedQ] = useState(urlQ);
  if (syncedQ !== urlQ) {
    setSyncedQ(urlQ);
    if (urlQ !== value.trim()) setValue(urlQ);
  }
  useEffect(() => () => clearTimeout(timer.current), []);

  const onChange = (next: string) => {
    setValue(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => update({ q: next.trim() || null }), 300);
  };

  const exportQs = new URLSearchParams(params.toString());
  exportQs.delete("page");
  exportQs.delete("pageSize");

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {search && (
        <div className="relative w-full sm:w-64">
          {pending ? (
            <Loader2 className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2 animate-spin" />
          ) : (
            <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
          )}
          <Input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="pr-8 pl-8"
          />
          {value && (
            <button
              type="button"
              onClick={() => onChange("")}
              aria-label="Clear search"
              className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2 -translate-y-1/2"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      )}
      {children}
      {exportResource && (
        <Button variant="outline" asChild className="ml-auto">
          <a href={`/api/export/${exportResource}${exportQs.size ? `?${exportQs.toString()}` : ""}`} download>
            <Download /> Export CSV
          </a>
        </Button>
      )}
    </div>
  );
}

/** Dropdown filter bound to a query-string parameter (empty value = all). */
export function FilterSelect({
  param,
  label,
  options,
  allLabel = "All",
}: {
  param: string;
  label: string;
  options: Array<{ value: string; label: string }>;
  allLabel?: string;
}) {
  const { params, update } = useQueryUpdater();
  return (
    <NativeSelect
      aria-label={label}
      className="h-8 w-auto"
      value={params.get(param) ?? ""}
      onChange={(e) => update({ [param]: e.target.value || null })}
    >
      <option value="">
        {label}: {allLabel}
      </option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </NativeSelect>
  );
}

export function PageSizeSelect({ pageSize }: { pageSize: number }) {
  const { update } = useQueryUpdater();
  return (
    <label className="text-muted-foreground flex items-center gap-2 text-sm">
      Rows
      <NativeSelect
        aria-label="Rows per page"
        className="h-8 w-auto"
        value={pageSize}
        onChange={(e) => update({ pageSize: e.target.value })}
      >
        {PAGE_SIZES.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </NativeSelect>
    </label>
  );
}
