import { ArrowLeft, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { ActionButton } from "@/components/shared/action-button";
import { StatusBadge } from "@/components/shared/misc";
import { ServiceForm } from "@/components/vendor/service-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { requireVendor } from "@/lib/rbac";
import { deleteServiceAction, toggleServicePausedAction, updateServiceAction } from "@/server/actions/services";
import { getVendorService } from "@/server/services/service-listing.service";

export const metadata: Metadata = { title: "Edit service" };

export default function EditServicePage(props: PageProps<"/vendor/services/[id]">) {
  return (
    <Suspense fallback={<DashboardPageSkeleton />}>
      <EditService {...props} />
    </Suspense>
  );
}

async function EditService({ params }: PageProps<"/vendor/services/[id]">) {
  const { vendor } = await requireVendor();
  const { id } = await params;
  const service = await getVendorService(vendor.id, id);
  if (!service) notFound();

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link href="/vendor/services" className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-sm">
          <ArrowLeft className="size-4" /> My services
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">{service.title}</h1>
            <StatusBadge status={service.status} label={service.status === "ACTIVE" ? "Live" : undefined} />
          </div>
          <div className="flex flex-wrap gap-2">
            {service.status === "ACTIVE" && (
              <Button variant="outline" asChild>
                <Link href={`/services/${service.slug}`} target="_blank">
                  <ExternalLink /> View live
                </Link>
              </Button>
            )}
            {service.status !== "SUSPENDED" && (
              <ActionButton
                action={toggleServicePausedAction}
                fields={{ serviceId: service.id, paused: String(service.status === "ACTIVE") }}
                variant="outline"
              >
                {service.status === "ACTIVE" ? "Pause" : "Resume"}
              </ActionButton>
            )}
            <ActionButton
              action={deleteServiceAction}
              fields={{ serviceId: service.id }}
              variant="ghost"
              className="text-destructive"
              confirm={{
                title: "Delete this service?",
                description: "Only possible while no customer has requested it. Otherwise pause it instead.",
                confirmLabel: "Delete",
              }}
            >
              Delete
            </ActionButton>
          </div>
        </div>
      </div>
      {service.status === "SUSPENDED" && (
        <Alert variant="destructive">
          <AlertTitle>Suspended by Agatesedge</AlertTitle>
          <AlertDescription>{service.statusReason ?? "Contact support to restore this service."}</AlertDescription>
        </Alert>
      )}
      {service.status === "PAUSED" && (
        <Alert>
          <AlertTitle>Paused</AlertTitle>
          <AlertDescription>Customers can&apos;t see or request this service until you resume it.</AlertDescription>
        </Alert>
      )}
      <ServiceForm action={updateServiceAction} submitLabel="Save changes" initial={service} />
    </div>
  );
}
