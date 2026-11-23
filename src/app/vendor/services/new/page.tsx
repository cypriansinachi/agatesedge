import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { PageHeader } from "@/components/shared/misc";
import { ServiceForm } from "@/components/vendor/service-form";
import { requireVendor } from "@/lib/rbac";
import { createServiceAction } from "@/server/actions/services";

export const metadata: Metadata = { title: "New service" };

export default function NewServicePage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Offer a service"
        description="Installation, repairs or maintenance you do yourself. It goes live as soon as you save it."
      />
      <Suspense fallback={<DashboardPageSkeleton />}>
        <NewServiceForm />
      </Suspense>
    </div>
  );
}

async function NewServiceForm() {
  const { vendor } = await requireVendor();
  return (
    <ServiceForm
      action={createServiceAction}
      submitLabel="Publish service"
      initial={{
        title: "",
        category: "",
        summary: "",
        description: "",
        priceType: "QUOTE",
        priceKobo: null,
        priceUnit: null,
        duration: null,
        areas: [vendor.state],
      }}
    />
  );
}
