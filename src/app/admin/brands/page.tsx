import { Pencil, Plus, Tags, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { TableCard } from "@/components/admin/admin-ui";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { ActionButton, FormDialogButton } from "@/components/shared/action-button";
import { FormField } from "@/components/shared/form-field";
import { EmptyState, PageHeader } from "@/components/shared/misc";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, pluralize } from "@/lib/format";
import { requireAdmin } from "@/lib/rbac";
import { deleteBrandAction, saveBrandAction } from "@/server/actions/admin";
import { listBrandsForAdmin } from "@/server/services/admin.service";

export const metadata: Metadata = { title: "Brands" };

export default function AdminBrandsPage() {
  return (
    <Suspense fallback={<DashboardPageSkeleton />}>
      <BrandsContent />
    </Suspense>
  );
}

function BrandNameField({ defaultValue }: { defaultValue?: string }) {
  return (
    <FormField name="name" label="Brand name" required hint="Shown on product pages and in storefront filters.">
      <Input id="name" name="name" defaultValue={defaultValue} required maxLength={60} placeholder="e.g. Samsung" />
    </FormField>
  );
}

async function BrandsContent() {
  await requireAdmin();
  const brands = await listBrandsForAdmin();
  const withProducts = brands.filter((b) => b._count.products > 0).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Brands"
        description={`${brands.length} brands · ${withProducts} with listed products. Vendors pick a brand when creating a product.`}
        actions={
          <FormDialogButton
            action={saveBrandAction}
            title="Add brand"
            submitLabel="Add brand"
            trigger={
              <>
                <Plus /> Add brand
              </>
            }
          >
            <BrandNameField />
          </FormDialogButton>
        }
      />

      {brands.length === 0 ? (
        <EmptyState icon={<Tags />} title="No brands yet" description="Add the brands vendors can attach to their products." />
      ) : (
        <TableCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Brand</TableHead>
                <TableHead>Slug</TableHead>
                <TableHead className="text-right">Products</TableHead>
                <TableHead>Added</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {brands.map((b) => (
                <TableRow key={b.id}>
                  <TableCell className="font-medium">{b.name}</TableCell>
                  <TableCell className="text-muted-foreground font-mono text-xs">{b.slug}</TableCell>
                  <TableCell className="text-right tabular-nums">{b._count.products}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(b.createdAt)}</TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1">
                      <FormDialogButton
                        action={saveBrandAction}
                        title={`Rename ${b.name}`}
                        description="Products keep their brand; only the name and slug change."
                        submitLabel="Save"
                        variant="ghost"
                        size="sm"
                        trigger={
                          <>
                            <Pencil /> Rename
                          </>
                        }
                      >
                        <input type="hidden" name="brandId" value={b.id} />
                        <BrandNameField defaultValue={b.name} />
                      </FormDialogButton>
                      <ActionButton
                        action={deleteBrandAction}
                        fields={{ id: b.id }}
                        variant="destructive"
                        size="icon-sm"
                        className="bg-transparent dark:bg-transparent"
                        confirm={{
                          title: `Delete ${b.name}?`,
                          description: b._count.products
                            ? `${pluralize(b._count.products, "product")} ${b._count.products === 1 ? "uses" : "use"} this brand and will be left without one.`
                            : "This brand is not used by any product.",
                          confirmLabel: "Delete brand",
                        }}
                      >
                        <Trash2 />
                        <span className="sr-only">Delete {b.name}</span>
                      </ActionButton>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
      )}
    </div>
  );
}
