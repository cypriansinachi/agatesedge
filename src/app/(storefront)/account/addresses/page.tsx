import { MapPin, Pencil, Plus } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ActionButton, FormDialogButton } from "@/components/shared/action-button";
import { EmptyState, PageHeader } from "@/components/shared/misc";
import { AddressFields } from "@/components/storefront/address-fields";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/rbac";
import { deleteAddressAction, saveAddressAction } from "@/server/actions/shop";
import { listAddresses } from "@/server/services/address.service";

export const metadata: Metadata = { title: "Addresses" };

export default function AddressesPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Address book"
        description="Saved delivery addresses for faster checkout."
        actions={
          <FormDialogButton
            action={saveAddressAction}
            title="Add address"
            trigger={
              <>
                <Plus /> Add address
              </>
            }
            submitLabel="Save address"
          >
            <AddressFields />
          </FormDialogButton>
        }
      />
      <Suspense fallback={<div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><Skeleton className="h-36" /><Skeleton className="h-36" /></div>}>
        <Addresses />
      </Suspense>
    </div>
  );
}

async function Addresses() {
  const user = await requireUser("/account/addresses");
  const addresses = await listAddresses(user.id);
  if (addresses.length === 0) {
    return <EmptyState icon={<MapPin />} title="No saved addresses" description="Add an address to speed up checkout." />;
  }
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {addresses.map((a) => (
        <Card key={a.id}>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="font-medium">{a.fullName}</p>
              {a.isDefault && <Badge variant="secondary">Default</Badge>}
            </div>
            <div className="text-muted-foreground space-y-0.5 text-sm">
              <p>{a.line1}</p>
              {a.line2 && <p>{a.line2}</p>}
              <p>
                {a.city}, {a.state}
              </p>
              <p>{a.phone}</p>
            </div>
            <div className="flex gap-2">
              <FormDialogButton
                action={saveAddressAction}
                title="Edit address"
                trigger={
                  <>
                    <Pencil /> Edit
                  </>
                }
                variant="outline"
                size="sm"
                submitLabel="Save changes"
              >
                <AddressFields defaults={a} />
              </FormDialogButton>
              <ActionButton
                action={deleteAddressAction}
                fields={{ addressId: a.id }}
                variant="ghost"
                size="sm"
                confirm={{ title: "Delete this address?", confirmLabel: "Delete" }}
              >
                Delete
              </ActionButton>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
