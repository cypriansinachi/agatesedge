import { ArrowLeft, CheckCircle2, Mail, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ActionButton, ReasonDialogButton } from "@/components/shared/action-button";
import { RatingStars, StatusBadge, StoreAvatar } from "@/components/shared/misc";
import { MessageThread } from "@/components/services/message-thread";
import { RequestProgress } from "@/components/services/request-progress";
import { ServiceReviewForm } from "@/components/services/service-review-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate, formatDateTime } from "@/lib/format";
import { formatNaira } from "@/lib/money";
import { requireUser } from "@/lib/rbac";
import { acceptQuoteAction, customerCancelRequestAction, customerMessageAction } from "@/server/actions/services";
import { canPerform, isOpen, SERVICE_REQUEST_STATUS_LABEL } from "@/server/domain/service-request";
import { getCustomerServiceRequest } from "@/server/services/service-request.service";

export const metadata: Metadata = { title: "Service request" };

export default function CustomerServiceRequestPage(props: PageProps<"/account/services/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-[32rem]" />}>
      <RequestDetail {...props} />
    </Suspense>
  );
}

async function RequestDetail({ params, searchParams }: PageProps<"/account/services/[id]">) {
  const { id } = await params;
  const user = await requireUser(`/account/services/${id}`);
  const [request, sp] = await Promise.all([getCustomerServiceRequest(user.id, id), searchParams]);
  if (!request) notFound();
  const provider = request.vendor;
  const booked = request.status === "ACCEPTED" || request.status === "COMPLETED";

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link href="/account/services" className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-sm">
          <ArrowLeft className="size-4" /> Service requests
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-tight">{request.service.title}</h1>
              <StatusBadge status={request.status} label={SERVICE_REQUEST_STATUS_LABEL[request.status]} />
            </div>
            <p className="text-muted-foreground text-sm">
              {request.reference} · sent {formatDateTime(request.createdAt)}
            </p>
          </div>
          {canPerform("cancel", "customer", request.status) && (
            <ReasonDialogButton
              action={customerCancelRequestAction}
              fields={{ requestId: request.id }}
              title="Cancel this request?"
              description={`${provider.storeName} will be told that you no longer need the job done.`}
              confirmLabel="Cancel request"
              reasonLabel="Reason"
              placeholder="e.g. Found someone closer, no longer needed"
              variant="outline"
            >
              Cancel request
            </ReasonDialogButton>
          )}
        </div>
      </div>

      {sp.sent === "1" && request.status === "REQUESTED" && (
        <Alert>
          <CheckCircle2 />
          <AlertTitle>Request sent to {provider.storeName}</AlertTitle>
          <AlertDescription>You&apos;ll get a notification when they reply with a quote or a question. Messages appear below.</AlertDescription>
        </Alert>
      )}
      {(request.status === "DECLINED" || request.status === "CANCELLED") && (
        <Alert variant="destructive">
          <AlertTitle>
            {request.status === "DECLINED"
              ? `${provider.storeName} declined this request`
              : request.closedBy === "customer"
                ? "You cancelled this request"
                : `${provider.storeName} cancelled this job`}
          </AlertTitle>
          <AlertDescription>{request.closeReason}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardContent>
          <RequestProgress request={request} />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-6">
          {request.quoteKobo != null && (
            <Card className={request.status === "QUOTED" ? "border-primary/40" : undefined}>
              <CardHeader>
                <CardTitle className="text-base">Quote from {provider.storeName}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-3xl font-semibold tabular-nums">{formatNaira(request.quoteKobo)}</p>
                    <p className="text-muted-foreground text-sm">
                      {request.visitDate ? `Proposed date: ${formatDate(request.visitDate)}` : "Date to be agreed"}
                      {request.quotedAt ? ` · sent ${formatDateTime(request.quotedAt)}` : ""}
                    </p>
                  </div>
                  {request.status === "QUOTED" && (
                    <ActionButton
                      action={acceptQuoteAction}
                      fields={{ requestId: request.id }}
                      confirm={{
                        title: `Accept ${formatNaira(request.quoteKobo)}?`,
                        description: `${provider.storeName} will be told the job is booked, and you'll see their phone number to confirm the visit. You pay them directly when the work is done.`,
                        confirmLabel: "Accept quote",
                      }}
                    >
                      Accept quote
                    </ActionButton>
                  )}
                </div>
                {request.quoteNote && <p className="bg-muted/60 rounded-md p-3 text-sm whitespace-pre-line">{request.quoteNote}</p>}
                {request.status === "QUOTED" && (
                  <p className="text-muted-foreground text-xs">
                    Questions about the price or date? Ask in the messages below; {provider.storeName} can send a revised quote.
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {request.status === "COMPLETED" && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{request.review ? "Your review" : "Review this job"}</CardTitle>
              </CardHeader>
              <CardContent>
                {request.review ? (
                  <div className="space-y-1.5">
                    <RatingStars value={request.review.rating} />
                    <p className="text-sm">{request.review.comment}</p>
                  </div>
                ) : (
                  <ServiceReviewForm requestId={request.id} providerName={provider.storeName} />
                )}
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
                action={customerMessageAction}
                canPost={isOpen(request.status) || request.status === "COMPLETED"}
                otherPartyName={provider.storeName}
                emptyText={`No messages yet. ${provider.storeName} usually replies with a quote or a question about the job.`}
              />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <StoreAvatar name={provider.storeName} logoUrl={provider.logoUrl} />
                <div className="min-w-0">
                  <Link href={`/stores/${provider.slug}`} className="font-medium hover:underline">
                    {provider.storeName}
                  </Link>
                  <p className="text-muted-foreground text-xs">
                    {provider.city}, {provider.state}
                  </p>
                </div>
              </div>
              {booked ? (
                <div className="space-y-2 border-t pt-3 text-sm">
                  <a href={`tel:${provider.phone}`} className="flex items-center gap-2 font-medium hover:underline">
                    <Phone className="size-4" /> {provider.phone}
                  </a>
                  <a href={`mailto:${provider.businessEmail}`} className="text-muted-foreground flex items-center gap-2 hover:underline">
                    <Mail className="size-4" /> {provider.businessEmail}
                  </a>
                </div>
              ) : (
                <p className="text-muted-foreground border-t pt-3 text-xs">Their phone number appears here once you accept a quote.</p>
              )}
              <Link href={`/services/${request.service.slug}`} className="text-primary block text-sm hover:underline">
                View service details
              </Link>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Your request</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="whitespace-pre-line">{request.details}</p>
              <dl className="text-muted-foreground space-y-1 border-t pt-3">
                <div>
                  <dt className="sr-only">Address</dt>
                  <dd>
                    {request.address}, {request.city}, {request.state}
                  </dd>
                </div>
                <div>
                  <dt className="sr-only">Phone</dt>
                  <dd>{request.contactPhone}</dd>
                </div>
                {request.preferredDate && (
                  <div>
                    <dt className="inline">Preferred date: </dt>
                    <dd className="inline">{formatDate(request.preferredDate)}</dd>
                  </div>
                )}
              </dl>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
