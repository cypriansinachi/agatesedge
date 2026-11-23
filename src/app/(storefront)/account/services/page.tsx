import { ChevronRight, MessageSquare, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState, PageHeader, StatusBadge, StoreAvatar } from "@/components/shared/misc";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/format";
import { formatNaira } from "@/lib/money";
import { requireUser } from "@/lib/rbac";
import { getServiceCategory } from "@/lib/service-categories";
import { SERVICE_REQUEST_STATUS_LABEL } from "@/server/domain/service-request";
import { listCustomerServiceRequests } from "@/server/services/service-request.service";

export const metadata: Metadata = { title: "Service requests" };

export default function ServiceRequestsPage(props: PageProps<"/account/services">) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Service requests"
        description="Jobs you've asked engineers to quote for, and the conversations about them."
        actions={
          <Button variant="outline" asChild>
            <Link href="/services">Find an engineer</Link>
          </Button>
        }
      />
      <Suspense fallback={<div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20" />)}</div>}>
        <RequestList {...props} />
      </Suspense>
    </div>
  );
}

async function RequestList({ searchParams }: PageProps<"/account/services">) {
  const user = await requireUser("/account/services");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const { rows, total, pageSize } = await listCustomerServiceRequests(user.id, page);

  if (total === 0) {
    return (
      <EmptyState
        icon={<Wrench />}
        title="No service requests yet"
        description="Need an electrician, solar installer or CCTV technician? Send a request and get a quote."
        action={
          <Button asChild>
            <Link href="/services">Browse services</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <ul className="divide-y rounded-lg border">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={`/account/services/${r.id}`} className="hover:bg-muted/50 flex items-center gap-4 p-4 transition-colors">
              <StoreAvatar name={r.vendor.storeName} logoUrl={r.vendor.logoUrl} />
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="truncate font-medium">{r.service.title}</p>
                <p className="text-muted-foreground truncate text-sm">
                  {r.vendor.storeName} · {getServiceCategory(r.service.category)?.short} · {r.reference}
                </p>
                <p className="text-muted-foreground flex items-center gap-3 text-xs">
                  <span>Requested {formatDate(r.createdAt)}</span>
                  {r._count.messages > 0 && (
                    <span className="flex items-center gap-1">
                      <MessageSquare className="size-3" /> {r._count.messages}
                    </span>
                  )}
                </p>
              </div>
              <div className="hidden text-right sm:block">
                <StatusBadge status={r.status} label={SERVICE_REQUEST_STATUS_LABEL[r.status]} />
                {r.quoteKobo != null && <p className="mt-1 text-sm font-medium tabular-nums">{formatNaira(r.quoteKobo)}</p>}
              </div>
              <ChevronRight className="text-muted-foreground size-4 shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
      <PaginationLinks page={page} pageSize={pageSize} total={total} basePath="/account/services" searchParams={sp} />
    </div>
  );
}
