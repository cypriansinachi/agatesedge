import { Star } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { discountPercent, formatNaira } from "@/lib/money";
import { cn } from "@/lib/utils";

export { BrandMark, Logo } from "./brand";

export function Price({
  priceKobo,
  compareAtKobo,
  size = "md",
  className,
}: {
  priceKobo: number;
  compareAtKobo?: number | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const off = discountPercent(priceKobo, compareAtKobo);
  return (
    <div className={cn("flex flex-wrap items-baseline gap-x-2 gap-y-1", className)}>
      <span className={cn("font-semibold", size === "lg" ? "text-3xl" : size === "md" ? "text-lg" : "text-sm")}>
        {formatNaira(priceKobo)}
      </span>
      {off > 0 && compareAtKobo && (
        <>
          <span className="text-muted-foreground text-sm line-through">{formatNaira(compareAtKobo)}</span>
          <Badge variant="secondary" className="bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300">
            -{off}%
          </Badge>
        </>
      )}
    </div>
  );
}

export function RatingStars({ value, count, size = "sm" }: { value: number; count?: number; size?: "sm" | "md" }) {
  const px = size === "md" ? "size-5" : "size-3.5";
  return (
    <div className="flex items-center gap-1" aria-label={`Rated ${value.toFixed(1)} out of 5`}>
      <div className="flex">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star
            key={i}
            className={cn(px, i <= Math.round(value) ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30")}
          />
        ))}
      </div>
      {count !== undefined && <span className="text-muted-foreground text-xs">({count})</span>}
    </div>
  );
}

const STATUS_STYLES: Record<string, string> = {
  // generic
  ACTIVE: "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  APPROVED: "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  PAID: "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  SUCCESSFUL: "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  DELIVERED: "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  COMPLETED: "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  PENDING: "bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300",
  PENDING_REVIEW: "bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300",
  PENDING_PAYMENT: "bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300",
  AWAITING_PAYMENT: "bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300",
  REQUESTED: "bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300",
  PROCESSING: "bg-sky-100 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300",
  SHIPPED: "bg-indigo-100 dark:bg-indigo-500/15 text-indigo-800 dark:text-indigo-300",
  // service requests and listings
  QUOTED: "bg-sky-100 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300",
  ACCEPTED: "bg-indigo-100 dark:bg-indigo-500/15 text-indigo-800 dark:text-indigo-300",
  DECLINED: "bg-rose-100 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300",
  PAUSED: "bg-zinc-100 dark:bg-zinc-500/20 text-zinc-700 dark:text-zinc-300",
  DRAFT: "bg-zinc-100 dark:bg-zinc-500/20 text-zinc-700 dark:text-zinc-300",
  ARCHIVED: "bg-zinc-100 dark:bg-zinc-500/20 text-zinc-700 dark:text-zinc-300",
  REJECTED: "bg-rose-100 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300",
  SUSPENDED: "bg-rose-100 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300",
  CANCELLED: "bg-rose-100 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300",
  FAILED: "bg-rose-100 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300",
  PAYMENT_FAILED: "bg-rose-100 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300",
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return (
    <Badge variant="secondary" className={cn("font-medium whitespace-nowrap", STATUS_STYLES[status])}>
      {label ?? status.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase())}
    </Badge>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-muted-foreground text-sm">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed px-6 py-14 text-center">
      {icon && <div className="text-muted-foreground/70 mb-3 [&_svg]:size-8 [&_svg]:stroke-[1.5]">{icon}</div>}
      <h3 className="font-medium">{title}</h3>
      {description && <p className="text-muted-foreground mt-1 max-w-sm text-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  icon,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: "default" | "warning" | "success";
}) {
  return (
    <Card className="gap-0 py-4 shadow-none">
      <CardContent className="flex items-start justify-between gap-3 px-4">
        <div className="min-w-0 space-y-1">
          <p className="text-muted-foreground text-sm">{label}</p>
          <p className="text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
          {hint && (
            <p
              className={cn(
                "text-xs",
                tone === "warning"
                  ? "text-amber-700 dark:text-amber-400"
                  : tone === "success"
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-muted-foreground",
              )}
            >
              {hint}
            </p>
          )}
        </div>
        {icon && <div className="text-muted-foreground/70 shrink-0 [&_svg]:size-4">{icon}</div>}
      </CardContent>
    </Card>
  );
}

export function SectionCard({
  title,
  description,
  action,
  children,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={className}>
      <div className="flex items-start justify-between gap-3 px-6">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {description && <p className="text-muted-foreground text-sm">{description}</p>}
        </div>
        {action}
      </div>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

/** Store logo, or the store's initials when it has none. */
export function StoreAvatar({
  name,
  logoUrl,
  className,
}: {
  name: string;
  logoUrl?: string | null;
  className?: string;
}) {
  const initials =
    name
      .split(/\s+/)
      .filter((w) => /^[A-Za-z0-9]/.test(w))
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") || "?";
  return (
    <span
      className={cn(
        "bg-muted text-foreground/80 relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-md border text-sm font-semibold",
        className,
      )}
    >
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- vendor logos can come from any configured storage host
        <img src={logoUrl} alt="" className="absolute inset-0 size-full object-cover" />
      ) : (
        initials
      )}
    </span>
  );
}
