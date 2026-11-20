import { CornerDownRight, FolderTree, Pencil, Plus, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { TableCard } from "@/components/admin/admin-ui";
import { CategoryFields } from "@/components/admin/category-fields";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { ActionButton, FormDialogButton } from "@/components/shared/action-button";
import { EmptyState, PageHeader, StatusBadge } from "@/components/shared/misc";
import { CategoryIcon } from "@/components/storefront/category-icon";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireAdmin } from "@/lib/rbac";
import { cn } from "@/lib/utils";
import { deleteCategoryAction, saveCategoryAction } from "@/server/actions/admin";
import { parseSpecTemplate } from "@/server/domain/specs";
import { listCategoriesForAdmin } from "@/server/services/admin.service";

export const metadata: Metadata = { title: "Categories" };

type CategoryRow = Awaited<ReturnType<typeof listCategoriesForAdmin>>[number];

export default function AdminCategoriesPage() {
  return (
    <Suspense fallback={<DashboardPageSkeleton />}>
      <CategoriesContent />
    </Suspense>
  );
}

async function CategoriesContent() {
  await requireAdmin();
  const categories = await listCategoriesForAdmin();

  const topLevel = categories.filter((c) => !c.parentId);
  const childrenOf = new Map<string, CategoryRow[]>();
  for (const c of categories) {
    if (c.parentId) childrenOf.set(c.parentId, [...(childrenOf.get(c.parentId) ?? []), c]);
  }
  const rows = topLevel.flatMap((parent) => [
    { category: parent, depth: 0 },
    ...(childrenOf.get(parent.id) ?? []).map((child) => ({ category: child, depth: 1 })),
  ]);
  const parents = topLevel.map((c) => ({ id: c.id, name: c.name }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories"
        description={`${topLevel.length} top-level · ${categories.length - topLevel.length} sub-categories. Spec templates define the technical fields vendors fill in.`}
        actions={
          <FormDialogButton
            action={saveCategoryAction}
            contentClassName="sm:max-w-2xl"
            title="New category"
            description="Sub-categories do not inherit specification templates, so give each one its own."
            submitLabel="Create category"
            trigger={
              <>
                <Plus /> New category
              </>
            }
          >
            <CategoryFields parents={parents} />
          </FormDialogButton>
        }
      />

      {rows.length === 0 ? (
        <EmptyState icon={<FolderTree />} title="No categories yet" description="Create your first category to start organising the catalog." />
      ) : (
        <TableCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Category</TableHead>
                <TableHead>Slug</TableHead>
                <TableHead className="text-right">Products</TableHead>
                <TableHead className="text-right">Spec fields</TableHead>
                <TableHead className="text-right">Sort</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(({ category: c, depth }) => {
                const children = childrenOf.get(c.id) ?? [];
                const childProducts = children.reduce((sum, ch) => sum + ch._count.products, 0);
                const specCount = parseSpecTemplate(c.specTemplate).length;
                const canDelete = c._count.products === 0 && children.length === 0;
                return (
                  <TableRow key={c.id} className={cn(depth === 0 && "bg-muted/20")}>
                    <TableCell>
                      <div className={cn("flex items-center gap-2", depth === 1 && "pl-6")}>
                        {depth === 1 && <CornerDownRight className="text-muted-foreground size-3.5 shrink-0" />}
                        <span
                          className={cn(
                            "grid size-7 shrink-0 place-items-center rounded-md",
                            depth === 0 ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
                          )}
                        >
                          <CategoryIcon name={c.icon} className="size-4" />
                        </span>
                        <div className="min-w-0">
                          <p className={cn(depth === 0 && "font-medium")}>{c.name}</p>
                          {c.description && (
                            <p className="text-muted-foreground max-w-72 truncate text-xs" title={c.description}>
                              {c.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground font-mono text-xs">{c.slug}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {c._count.products}
                      {depth === 0 && childProducts > 0 && (
                        <span className="text-muted-foreground block text-xs">+{childProducts} in sub-categories</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{specCount || "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.sortOrder}</TableCell>
                    <TableCell>
                      <StatusBadge status={c.isActive ? "ACTIVE" : "ARCHIVED"} label={c.isActive ? "Active" : "Inactive"} />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <FormDialogButton
                          action={saveCategoryAction}
                          contentClassName="sm:max-w-2xl"
                          title={`Edit ${c.name}`}
                          submitLabel="Save changes"
                          variant="ghost"
                          size="sm"
                          trigger={
                            <>
                              <Pencil /> Edit
                            </>
                          }
                        >
                          <CategoryFields
                            parents={parents}
                            category={{
                              id: c.id,
                              name: c.name,
                              description: c.description,
                              icon: c.icon,
                              parentId: c.parentId,
                              sortOrder: c.sortOrder,
                              isActive: c.isActive,
                              specTemplate: c.specTemplate,
                              hasChildren: children.length > 0,
                            }}
                          />
                        </FormDialogButton>
                        {canDelete ? (
                          <ActionButton
                            action={deleteCategoryAction}
                            fields={{ id: c.id }}
                            variant="destructive"
                            size="icon-sm"
                            className="bg-transparent dark:bg-transparent"
                            confirm={{
                              title: `Delete ${c.name}?`,
                              description: "This permanently removes the category. This cannot be undone.",
                              confirmLabel: "Delete",
                            }}
                          >
                            <Trash2 />
                            <span className="sr-only">Delete {c.name}</span>
                          </ActionButton>
                        ) : (
                          <span
                            className="text-muted-foreground/40 grid size-7 place-items-center"
                            title={
                              children.length
                                ? "Move or delete its sub-categories first"
                                : "Has products. Deactivate it instead."
                            }
                          >
                            <Trash2 className="size-3.5" />
                            <span className="sr-only">Cannot delete</span>
                          </span>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableCard>
      )}
    </div>
  );
}
