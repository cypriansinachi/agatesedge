import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { PageHeader } from "@/components/shared/misc";
import { ProductForm } from "@/components/vendor/product-form";
import { requireVendor } from "@/lib/rbac";
import { createProductAction } from "@/server/actions/vendor";
import { getProductFormOptions } from "@/server/queries/vendor-form-data";

export const metadata: Metadata = { title: "New product" };

export default function NewProductPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Add a product" description="Fill in the details customers need to buy with confidence." />
      <Suspense fallback={<DashboardPageSkeleton />}>
        <NewProductForm />
      </Suspense>
    </div>
  );
}

async function NewProductForm() {
  await requireVendor();
  const { categories, brands } = await getProductFormOptions();
  return <ProductForm action={createProductAction} categories={categories} brands={brands} />;
}
