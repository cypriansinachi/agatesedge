import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CatalogView } from "@/components/storefront/catalog-view";
import { CategoryIcon } from "@/components/storefront/category-icon";
import { ProductGridSkeleton } from "@/components/storefront/product-card";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Skeleton } from "@/components/ui/skeleton";
import { getCategoryBySlug } from "@/server/services/catalog.service";

export default function CategoryPage(props: PageProps<"/category/[slug]">) {
  return (
    <div className="container-page space-y-6 py-8">
      <Suspense
        fallback={
          <div className="space-y-6">
            <Skeleton className="h-10 w-72" />
            <ProductGridSkeleton count={12} />
          </div>
        }
      >
        <CategoryContent {...props} />
      </Suspense>
    </div>
  );
}

async function CategoryContent({ params, searchParams }: PageProps<"/category/[slug]">) {
  const { slug } = await params;
  const [category, sp] = await Promise.all([getCategoryBySlug(slug), searchParams]);
  if (!category || !category.isActive) notFound();

  return (
    <div className="space-y-6">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/">Home</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          {category.parent && (
            <>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href={`/category/${category.parent.slug}`}>{category.parent.name}</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
            </>
          )}
          <BreadcrumbItem>
            <BreadcrumbPage>{category.name}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <div className="flex items-center gap-3">
        <span className="bg-primary/10 text-primary grid size-12 place-items-center rounded-xl">
          <CategoryIcon name={category.icon} className="size-6" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{category.name}</h1>
          {category.description && <p className="text-muted-foreground text-sm">{category.description}</p>}
        </div>
      </div>
      {category.children.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {category.children.map((c) => (
            <Link key={c.slug} href={`/category/${c.slug}`} className="hover:border-primary/50 rounded-full border px-3 py-1.5 text-sm">
              {c.name}
            </Link>
          ))}
        </div>
      )}
      <CatalogView searchParams={sp} basePath={`/category/${slug}`} categorySlug={slug} hideCategoryFilter />
    </div>
  );
}
