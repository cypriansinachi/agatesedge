import { CheckCircle2, Circle, CircleX } from "lucide-react";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { VENDOR_ORDER_STATUS_LABEL, type VendorOrderStatus } from "@/server/domain/order-state";

const STEPS: VendorOrderStatus[] = ["AWAITING_PAYMENT", "PROCESSING", "SHIPPED", "DELIVERED"];

/** Visual progress tracker for a vendor shipment plus its event history. */
export function OrderTimeline({
  status,
  events,
}: {
  status: VendorOrderStatus;
  events: Array<{ id: string; status: VendorOrderStatus; note: string | null; createdAt: Date }>;
}) {
  const reached = status === "CANCELLED" ? -1 : STEPS.indexOf(status);
  return (
    <div className="space-y-4">
      {status !== "CANCELLED" && (
        <ol className="grid grid-cols-4 gap-2">
          {STEPS.map((step, i) => (
            <li key={step} className="flex flex-col items-center gap-1 text-center">
              <span className={cn("h-1.5 w-full rounded-full", i <= reached ? "bg-primary" : "bg-muted")} />
              <span className={cn("text-[11px] sm:text-xs", i <= reached ? "text-foreground font-medium" : "text-muted-foreground")}>
                {VENDOR_ORDER_STATUS_LABEL[step]}
              </span>
            </li>
          ))}
        </ol>
      )}
      <ul className="space-y-3">
        {events.map((e) => (
          <li key={e.id} className="flex gap-3 text-sm">
            {e.status === "CANCELLED" ? (
              <CircleX className="text-destructive mt-0.5 size-4 shrink-0" />
            ) : e.status === "DELIVERED" ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Circle className="text-primary mt-0.5 size-4 shrink-0" />
            )}
            <div>
              <p className="font-medium">{VENDOR_ORDER_STATUS_LABEL[e.status]}</p>
              {e.note && <p className="text-muted-foreground">{e.note}</p>}
              <p className="text-muted-foreground text-xs">{formatDateTime(e.createdAt)}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
