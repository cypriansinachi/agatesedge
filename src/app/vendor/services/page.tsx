import { Plus, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { EmptyState, PageHeader, RatingStars, StatusBadge } from "@/components/shared/misc";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireVendor } from "@/lib/rbac";
import { getServiceCategory, servicePriceLabel } from "@/lib/service-categories";
import { listVendorServices } from "@/server/services/service-listing.service";

export const metadata: Metadata = { title: "My services" };

export default function VendorServicesPage(props: PageProps<"/vendor/services">) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="My services"
        description="Installation, repair and maintenance work customers can request from you."
        actions={
          <Button asChild>
            <Link href="/vendor/services/new">
              <Plus /> Offer a service
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<DashboardPageSkeleton />}>
        <ServicesTable {...props} />
      </Suspense>
    </div>
  );
}

async function ServicesTable({ searchParams }: PageProps<"/vendor/services">) {
  const { vendor } = await requireVendor();
  const [services, sp] = await Promise.all([listVendorServices(vendor.id), searchParams]);

  return (
    <div className="space-y-4">
      {sp.created === "1" && (
        <Alert>
          <AlertDescription>Your service is live. Customers can now find it under Services and send you requests.</AlertDescription>
        </Alert>
      )}
      {services.length === 0 ? (
        <EmptyState
          icon={<Wrench />}
          title="You don't offer any services yet"
          description="Electricians, installers and technicians can list their work here and receive requests from customers nearby."
          action={
            <Button asChild>
              <Link href="/vendor/services/new">Offer a service</Link>
            </Button>
          }
        />
      ) : (
        <Card className="gap-0 overflow-x-auto py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Service</TableHead>
                <TableHead>Price</TableHead>
                <TableHead className="text-right">Open requests</TableHead>
                <TableHead className="text-right">Jobs done</TableHead>
                <TableHead>Rating</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {services.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="max-w-80">
                    <p className="truncate font-medium">{s.title}</p>
                    <p className="text-muted-foreground truncate text-xs">
                      {getServiceCategory(s.category)?.short} · {s.areas.length === 37 ? "All states" : s.areas.join(", ")}
                    </p>
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap">{servicePriceLabel(s)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {s.openRequests > 0 ? (
                      <Link href="/vendor/service-requests" className="text-primary font-medium hover:underline">
                        {s.openRequests}
                      </Link>
                    ) : (
                      0
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{s.jobsCompleted}</TableCell>
                  <TableCell>
                    {s.ratingCount > 0 ? (
                      <span className="flex items-center gap-1 text-sm">
                        <RatingStars value={s.ratingAvg} /> {s.ratingAvg.toFixed(1)}
                      </span>
                    ) : (
                      <span className="text-muted-foreground text-sm">None yet</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={s.status} label={s.status === "ACTIVE" ? "Live" : undefined} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" asChild>
                      <Link href={`/vendor/services/${s.id}`}>Edit</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
