import Link from "next/link";
import { cn } from "@/lib/utils";

export interface FilterTab {
  /** Query value; undefined means "no filter" (the All tab). */
  value?: string;
  label: string;
  count?: number;
}

/**
 * Server-rendered segmented tabs that filter a list via a query param.
 * Other params in `keep` (e.g. the search term) are preserved; `page` is reset.
 */
export function FilterTabs({
  basePath,
  param = "status",
  current,
  tabs,
  keep = {},
  className,
}: {
  basePath: string;
  param?: string;
  current?: string;
  tabs: FilterTab[];
  /** Params to preserve (usually the page's whole searchParams); `page` is always reset. */
  keep?: Record<string, string | string[] | undefined>;
  className?: string;
}) {
  const hrefFor = (value?: string) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(keep)) {
      if (!v || k === param || k === "page") continue;
      for (const item of Array.isArray(v) ? v : [v]) qs.append(k, item);
    }
    if (value) qs.set(param, value);
    const s = qs.toString();
    return s ? `${basePath}?${s}` : basePath;
  };

  return (
    <nav aria-label="Filter" className={cn("max-w-full overflow-x-auto", className)}>
      <div className="bg-muted inline-flex items-center gap-1 rounded-lg p-1">
        {tabs.map((tab) => {
          const active = (tab.value ?? "") === (current ?? "");
          return (
            <Link
              key={tab.label}
              href={hrefFor(tab.value)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
                active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span
                  className={cn(
                    "min-w-5 rounded-full px-1.5 text-center text-xs tabular-nums",
                    active ? "bg-primary/10 text-primary" : "bg-background/70",
                  )}
                >
                  {tab.count}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
