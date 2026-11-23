import { ArrowLeft, Mail, Phone, Send } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { ActionButton, FormDialogButton, ReasonDialogButton } from "@/components/shared/action-button";
import { FormField } from "@/components/shared/form-field";
import { RatingStars, StatusBadge } from "@/components/shared/misc";
import { MessageThread } from "@/components/services/message-thread";
import { RequestProgress } from "@/components/services/request-progress";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, formatDateTime } from "@/lib/format";
import { formatNaira, koboToNaira } from "@/lib/money";
import { requireVendor } from "@/lib/rbac";
import { servicePriceLabel } from "@/lib/service-categories";
import { completeRequestAction, providerCloseRequestAction, providerMessageAction, sendQuoteAction } from "@/server/actions/services";
import { canPerform, isOpen, SERVICE_REQUEST_STATUS_LABEL } from "@/server/domain/service-request";
import { getVendorServiceRequest } from "@/server/services/service-request.service";

export const metadata: Metadata = { title: "Service request" };

export default function VendorServiceRequestPage(props: PageProps<"/vendor/service-requests/[id]">) {
  return (
    <Suspense fallback={<DashboardPageSkeleton />}>
      <RequestDetail {...props} />
    </Suspense>
  );
}

async function RequestDetail({ params }: PageProps<"/vendor/service-requests/[id]">) {
  const { user, vendor } = await requireVendor();
  const { id } = await params;
  const request = await getVendorServiceRequest(vendor.id, id);
  if (!request) notFound();
  const canQuote = canPerform("quote", "provider", request.status);
  const today = new Date().toISOString().slice(0, 10);
  const suggested = request.quoteKobo ?? (request.service.priceType === "FIXED" ? request.service.priceKobo : null);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link href="/vendor/service-requests" className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-sm">
          <ArrowLeft className="size-4" /> All requests
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-tight">{request.service.title}</h1>
              <StatusBadge status={request.status} label={SERVICE_REQUEST_STATUS_LABEL[request.status]} />
            </div>
            <p className="text-muted-foreground text-sm">
              {request.reference} · from {request.customer.name} · {formatDateTime(request.createdAt)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canQuote && (
              <FormDialogButton
                action={sendQuoteAction}
                title={request.status === "QUOTED" ? "Revise your quote" : "Send a quote"}
                description="The customer sees the price, your message and the proposed date, and can accept it in one click."
                trigger={
                  <>
                    <Send /> {request.status === "QUOTED" ? "Revise quote" : "Send quote"}
                  </>
                }
                submitLabel="Send quote"
              >
                <input type="hidden" name="requestId" value={request.id} />
                <FormField name="amount" label="Price for the job (₦)" required hint={`Your listed price: ${servicePriceLabel(request.service)}`}>
                  <Input
                    id="amount"
                    name="amount"
                    type="number"
                    min={1}
                    step="any"
                    required
                    defaultValue={suggested != null ? koboToNaira(suggested) : ""}
                  />
                </FormField>
                <FormField name="visitDate" label="Proposed date">
                  <Input id="visitDate" name="visitDate" type="date" min={today} />
                </FormField>
                <FormField name="note" label="Message to the customer" required hint="What's included, materials, how long it takes.">
                  <Textarea id="note" name="note" rows={4} required minLength={5} defaultValue={request.quoteNote ?? ""} />
                </FormField>
              </FormDialogButton>
            )}
            {request.status === "ACCEPTED" && (
              <ActionButton
                action={completeRequestAction}
                fields={{ requestId: request.id }}
                confirm={{
                  title: "Mark this job as completed?",
                  description: "Do this once the work is finished. The customer will be asked to review it.",
                  confirmLabel: "Mark completed",
                }}
              >
                Mark as completed
              </ActionButton>
            )}
            {(canPerform("decline", "provider", request.status) || canPerform("cancel", "provider", request.status)) && (
              <ReasonDialogButton
                action={providerCloseRequestAction}
                fields={{ requestId: request.id }}
                title={request.status === "ACCEPTED" ? "Cancel this booked job?" : "Decline this request?"}
                description="The customer is told immediately, with your reason, so they can find someone else."
                confirmLabel={request.status === "ACCEPTED" ? "Cancel job" : "Decline"}
                placeholder="e.g. Fully booked this week, outside my area"
                variant="outline"
              >
                {request.status === "ACCEPTED" ? "Cancel job" : "Decline"}
              </ReasonDialogButton>
            )}
          </div>
        </div>
      </div>

      {request.status === "REQUESTED" && (
        <Alert>
          <Send />
          <AlertTitle>Waiting for your reply</AlertTitle>
          <AlertDescription>Send a quote, or ask the customer a question below if you need more detail first.</AlertDescription>
        </Alert>
      )}
      {request.status === "ACCEPTED" && (
        <Alert>
          <Phone />
          <AlertTitle>Booked</AlertTitle>
          <AlertDescription>
            {request.customer.name} accepted your quote. Call {request.contactPhone} to confirm the visit, then mark the job as completed when
            it&apos;s done.
          </AlertDescription>
        </Alert>
      )}
      {(request.status === "DECLINED" || request.status === "CANCELLED") && (
        <Alert variant="destructive">
          <AlertTitle>
            {request.status === "DECLINED" ? "You declined this request" : request.closedBy === "customer" ? "Cancelled by the customer" : "You cancelled this job"}
          </AlertTitle>
          <AlertDescription>{request.closeReason}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardContent>
          <RequestProgress request={request} />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">The job</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="whitespace-pre-line">{request.details}</p>
              {request.preferredDate && <p className="text-muted-foreground">Preferred date: {formatDate(request.preferredDate)}</p>}
            </CardContent>
          </Card>
          {request.review && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Customer review</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5">
                <RatingStars value={request.review.rating} />
                <p className="text-sm">{request.review.comment}</p>
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Messages</CardTitle>
            </CardHeader>
            <CardContent>
              <MessageThread
                messages={request.messages}
                currentUserId={user.id}
                requestId={request.id}
                action={providerMessageAction}
                canPost={isOpen(request.status) || request.status === "COMPLETED"}
                otherPartyName={request.customer.name}
                emptyText="No messages yet. Ask a question if you need photos, measurements or access details before quoting."
              />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Customer</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="font-medium">{request.customer.name}</p>
              <p className="text-muted-foreground">
                {request.address}
                <br />
                {request.city}, {request.state}
              </p>
              <a href={`tel:${request.contactPhone}`} className="flex items-center gap-2 hover:underline">
                <Phone className="size-4" /> {request.contactPhone}
              </a>
              <a href={`mailto:${request.customer.email}`} className="text-muted-foreground flex items-center gap-2 hover:underline">
                <Mail className="size-4" /> {request.customer.email}
              </a>
            </CardContent>
          </Card>
          {request.quoteKobo != null && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Your quote</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-sm">
                <p className="text-2xl font-semibold tabular-nums">{formatNaira(request.quoteKobo)}</p>
                <p className="text-muted-foreground">
                  {request.visitDate ? `Proposed ${formatDate(request.visitDate)}` : "No date proposed"}
                  {request.quotedAt ? ` · sent ${formatDate(request.quotedAt)}` : ""}
                </p>
                <p className="text-muted-foreground pt-2 text-xs">You collect payment from the customer directly once the job is done.</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
