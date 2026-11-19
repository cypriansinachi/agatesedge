import { ArrowRight, ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** Card that hosts a full-bleed table (the table itself scrolls horizontally). */
export function TableCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <Card
      className={cn(
        "gap-0 py-0 [&_td:first-child]:pl-4 [&_td:last-child]:pr-4 [&_th:first-child]:pl-4 [&_th:last-child]:pr-4 [&_thead]:bg-muted/40",
        className,
      )}
    >
      {children}
    </Card>
  );
}

/** Label/value grid for detail pages. */
export function DetailList({
  items,
  className,
}: {
  items: Array<{ label: ReactNode; value: ReactNode; hidden?: boolean; wide?: boolean }>;
  className?: string;
}) {
  return (
    <dl className={cn("grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2", className)}>
      {items
        .filter((item) => !item.hidden)
        .map((item, i) => (
          <div key={i} className={cn("min-w-0 space-y-0.5", item.wide && "sm:col-span-2")}>
            <dt className="text-muted-foreground text-xs font-medium">{item.label}</dt>
            <dd className="font-medium break-words">
              {item.value === null || item.value === undefined || item.value === "" ? (
                <span className="text-muted-foreground font-normal">—</span>
              ) : (
                item.value
              )}
            </dd>
          </div>
        ))}
    </dl>
  );
}

/** A "label ........ value" row used for totals and balances. */
export function StatRow({
  label,
  value,
  emphasis,
  tone,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  emphasis?: boolean;
  tone?: "negative" | "positive";
  className?: string;
}) {
  return (
    <div className={cn("flex items-center justify-between gap-4 text-sm", emphasis && "border-t pt-2 font-semibold", className)}>
      <span className={emphasis ? undefined : "text-muted-foreground"}>{label}</span>
      <span
        className={cn(
          "tabular-nums",
          !emphasis && "font-medium",
          tone === "negative" && "text-rose-600 dark:text-rose-400",
          tone === "positive" && "text-emerald-600 dark:text-emerald-400",
        )}
      >
        {value}
      </span>
    </div>
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Button variant="ghost" size="sm" asChild className="text-muted-foreground -ml-2 w-fit">
      <Link href={href}>
        <ChevronLeft /> {children}
      </Link>
    </Button>
  );
}

/** Dashboard tile for a queue that needs admin attention. */
export function ActionNeededCard({
  href,
  label,
  count,
  detail,
  icon,
}: {
  href: string;
  label: string;
  count: number;
  detail?: ReactNode;
  icon: ReactNode;
}) {
  const pending = count > 0;
  return (
    <Link href={href} className="group focus-visible:ring-ring/50 rounded-xl outline-none focus-visible:ring-3">
      <Card
        className={cn(
          "h-full py-4 transition-colors",
          pending ? "bg-amber-500/5 ring-amber-500/30 group-hover:ring-amber-500/60" : "group-hover:ring-foreground/20",
        )}
      >
        <CardContent className="flex items-start gap-3 px-4">
          <div
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-lg [&_svg]:size-5",
              pending ? "bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400" : "bg-muted text-muted-foreground",
            )}
          >
            {icon}
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">{label}</p>
            <p className="text-2xl font-semibold tabular-nums">{count}</p>
            <p className="text-muted-foreground text-xs">{pending ? detail : "All clear"}</p>
          </div>
          <ArrowRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
        </CardContent>
      </Card>
    </Link>
  );
}

const ROLE_STYLES: Record<string, string> = {
  admin: "bg-violet-100 text-violet-800",
  vendor: "bg-sky-100 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300",
  customer: "bg-zinc-100 dark:bg-zinc-500/20 text-zinc-700 dark:text-zinc-300",
};

export function RoleBadge({ role }: { role: string | null }) {
  const value = role ?? "customer";
  return (
    <Badge variant="secondary" className={cn("font-medium capitalize", ROLE_STYLES[value])}>
      {value}
    </Badge>
  );
}

/** Collapsible pretty-printed JSON (e.g. audit log metadata). */
export function JsonDetails({ value, summary = "View" }: { value: unknown; summary?: string }) {
  if (value === null || value === undefined) return <span className="text-muted-foreground">—</span>;
  return (
    <details className="max-w-md">
      <summary className="text-primary cursor-pointer text-xs font-medium select-none">{summary}</summary>
      <pre className="bg-muted mt-2 max-h-72 overflow-auto rounded-md p-2 font-mono text-xs leading-relaxed">
        {JSON.stringify(value, null, 2)}
      </pre>
    </details>
  );
}
