import { Check } from "lucide-react";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

interface RequestDates {
  status: string;
  createdAt: Date;
  quotedAt: Date | null;
  acceptedAt: Date | null;
  completedAt: Date | null;
}

/** Four-step progress for an open or completed request. */
export function RequestProgress({ request }: { request: RequestDates }) {
  const steps = [
    { label: "Requested", at: request.createdAt },
    { label: "Quoted", at: request.quotedAt },
    { label: "Booked", at: request.acceptedAt },
    { label: "Completed", at: request.completedAt },
  ];
  const closed = request.status === "DECLINED" || request.status === "CANCELLED";
  return (
    <ol className="grid grid-cols-4 gap-2">
      {steps.map((step, i) => {
        const done = !!step.at;
        const current = !closed && !done && (i === 0 || !!steps[i - 1].at);
        return (
          <li key={step.label} className="space-y-2">
            <div className={cn("h-1 rounded-full", done ? "bg-primary" : current ? "bg-primary/35" : "bg-muted")} />
            <div className="flex items-start gap-1.5 text-xs sm:text-sm">
              {done && <Check className="text-primary mt-0.5 size-3.5 shrink-0" />}
              <div>
                <p className={cn(done || current ? "font-medium" : "text-muted-foreground")}>{step.label}</p>
                {step.at && <p className="text-muted-foreground text-xs">{formatDate(step.at)}</p>}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
