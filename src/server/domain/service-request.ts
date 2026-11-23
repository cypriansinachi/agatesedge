import type { ServiceRequestStatus } from "@/generated/prisma/enums";
import { AppError } from "@/lib/errors";

/**
 * Service request life cycle:
 *
 *   REQUESTED ──quote──▶ QUOTED ──accept──▶ ACCEPTED ──complete──▶ COMPLETED
 *       │                 │  ▲ (revise)        │
 *       ├─decline/cancel──┴──┘                 └──cancel──▶ CANCELLED
 *       ▼
 *   DECLINED (provider) · CANCELLED (customer)
 *
 * Who may perform each step is enforced here, so the rules live in one place and
 * are unit-tested (tests/unit/service-request.test.ts).
 */
export type ServiceRequestAction = "quote" | "decline" | "accept" | "complete" | "cancel";
export type ServiceParty = "customer" | "provider";

const RULES: Record<ServiceRequestAction, { by: ServiceParty[]; from: ServiceRequestStatus[]; to: ServiceRequestStatus }> = {
  quote: { by: ["provider"], from: ["REQUESTED", "QUOTED"], to: "QUOTED" },
  decline: { by: ["provider"], from: ["REQUESTED", "QUOTED"], to: "DECLINED" },
  accept: { by: ["customer"], from: ["QUOTED"], to: "ACCEPTED" },
  complete: { by: ["provider"], from: ["ACCEPTED"], to: "COMPLETED" },
  cancel: { by: ["customer", "provider"], from: ["REQUESTED", "QUOTED", "ACCEPTED"], to: "CANCELLED" },
};

export function canPerform(action: ServiceRequestAction, party: ServiceParty, status: ServiceRequestStatus): boolean {
  const rule = RULES[action];
  if (!rule.by.includes(party)) return false;
  // A provider withdraws before booking by declining; after booking they cancel.
  if (action === "cancel" && party === "provider") return status === "ACCEPTED";
  return rule.from.includes(status);
}

/** Returns the next status, or throws a user-facing error if the step is not allowed. */
export function nextServiceStatus(action: ServiceRequestAction, party: ServiceParty, status: ServiceRequestStatus): ServiceRequestStatus {
  if (!canPerform(action, party, status)) {
    throw new AppError(`This request is ${SERVICE_REQUEST_STATUS_LABEL[status].toLowerCase()} and can no longer be changed that way.`);
  }
  return RULES[action].to;
}

export const OPEN_SERVICE_STATUSES: ServiceRequestStatus[] = ["REQUESTED", "QUOTED", "ACCEPTED"];

export function isOpen(status: ServiceRequestStatus) {
  return OPEN_SERVICE_STATUSES.includes(status);
}

export const SERVICE_REQUEST_STATUS_LABEL: Record<ServiceRequestStatus, string> = {
  REQUESTED: "Awaiting quote",
  QUOTED: "Quote sent",
  ACCEPTED: "Booked",
  COMPLETED: "Completed",
  DECLINED: "Declined",
  CANCELLED: "Cancelled",
};
