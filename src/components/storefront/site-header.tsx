import { ChevronDown, Menu, ShoppingCart, Wrench } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/rbac";
import { getCachedCategoryTree } from "@/server/queries/cached";
import { cartItemCount } from "@/server/services/cart.service";
import { listNotifications, unreadCount } from "@/server/services/notification.service";
import { Logo } from "../shared/misc";
import { NotificationBell } from "../shared/notification-bell";
import { ThemeToggle } from "../shared/theme";
import { UserMenu } from "../shared/user-menu";
import { CategoryIcon } from "./category-icon";
import { SearchBox, SearchBoxFallback } from "./search-box";

export function SiteHeader() {
  return (
    <header className="bg-background sticky top-0 z-40 border-b">
      <div className="bg-brand-blue-deep hidden text-xs text-white/80 md:block">
        <div className="container-page flex h-8 items-center justify-between gap-4">
          <p>Delivery across Nigeria · Pay by card, bank transfer or USSD</p>
          <nav aria-label="Shortcuts" className="flex items-center gap-5">
            <Link href="/services" className="hover:text-white hover:underline">
              Hire an engineer
            </Link>
            <Link href="/sell" className="hover:text-white hover:underline">
              Sell on Agatesedge
            </Link>
            <Link href="/account/orders" className="hover:text-white hover:underline">
              Track an order
            </Link>
          </nav>
        </div>
      </div>
      <div className="container-page flex h-16 items-center gap-3 md:gap-6">
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
              <Menu className="size-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72">
            <SheetHeader>
              <SheetTitle>Shop by category</SheetTitle>
            </SheetHeader>
            <Suspense fallback={<div className="space-y-2 px-4">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-8" />)}</div>}>
              <MobileCategoryList />
            </Suspense>
          </SheetContent>
        </Sheet>
        <Logo />
        <Suspense fallback={<SearchBoxFallback className="hidden max-w-xl md:block" />}>
          <SearchBox className="hidden max-w-xl md:block" />
        </Suspense>
        <div className="ml-auto flex items-center gap-1">
          <ThemeToggle />
          <Suspense fallback={<Skeleton className="h-8 w-28" />}>
            <HeaderActions />
          </Suspense>
        </div>
      </div>
      <div className="container-page pb-3 md:hidden">
        <Suspense fallback={<SearchBoxFallback />}>
          <SearchBox />
        </Suspense>
      </div>
      <div className="hidden border-t md:block">
        <nav aria-label="Departments" className="container-page flex h-10 items-center gap-5 overflow-x-auto text-sm">
          <Suspense fallback={<Skeleton className="h-6 w-2/3" />}>
            <CategoryBar />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}

async function CategoryBar() {
  await connection();
  const categories = await getCachedCategoryTree();
  // Show what fits on one line at desktop widths; the rest go under "More".
  const inline = categories.slice(0, 8);
  const more = categories.slice(8);
  return (
    <>
      <Link href="/products" className="font-medium whitespace-nowrap underline-offset-4 hover:underline">
        All products
      </Link>
      <Link href="/services" className="text-primary font-medium whitespace-nowrap underline-offset-4 hover:underline">
        Services
      </Link>
      {inline.map((c) => (
        <Link
          key={c.id}
          href={`/category/${c.slug}`}
          className="text-foreground/75 hover:text-foreground whitespace-nowrap underline-offset-4 hover:underline"
        >
          {c.name}
        </Link>
      ))}
      {more.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger className="text-foreground/75 hover:text-foreground data-[state=open]:text-foreground flex items-center gap-0.5 whitespace-nowrap outline-none">
            More <ChevronDown className="size-3.5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-52">
            {more.map((c) => (
              <DropdownMenuItem key={c.id} asChild>
                <Link href={`/category/${c.slug}`}>{c.name}</Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </>
  );
}

async function MobileCategoryList() {
  await connection();
  const categories = await getCachedCategoryTree();
  return (
    <nav className="grid gap-1 px-2">
      {categories.map((c) => (
        <Link key={c.id} href={`/category/${c.slug}`} className="hover:bg-muted flex items-center gap-2 rounded-md px-3 py-2 text-sm">
          <CategoryIcon name={c.icon} className="size-4" />
          {c.name}
        </Link>
      ))}
      <Link href="/services" className="hover:bg-muted mt-2 flex items-center gap-2 rounded-md border-t px-3 py-2 pt-3 text-sm font-medium">
        <Wrench className="size-4" />
        Hire an engineer
      </Link>
      <Link href="/sell" className="text-primary mt-2 px-3 py-2 text-sm font-medium">
        Sell on Agatesedge
      </Link>
    </nav>
  );
}

async function HeaderActions() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <>
        <Button variant="ghost" size="icon" asChild aria-label="Cart">
          <Link href="/cart">
            <ShoppingCart className="size-5" />
          </Link>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link href="/sign-in">Sign in</Link>
        </Button>
        <Button size="sm" asChild className="hidden sm:inline-flex">
          <Link href="/sign-up">Create account</Link>
        </Button>
      </>
    );
  }
  const [count, unread, notifications] = await Promise.all([
    cartItemCount(user.id),
    unreadCount(user.id),
    listNotifications(user.id, 8),
  ]);
  return (
    <>
      {user.role !== "customer" && (
        <Button variant="outline" size="sm" asChild className="hidden lg:inline-flex">
          <Link href={user.role === "admin" ? "/admin" : "/vendor"}>{user.role === "admin" ? "Admin console" : "Vendor dashboard"}</Link>
        </Button>
      )}
      <NotificationBell notifications={notifications} unread={unread} />
      <Button variant="ghost" size="icon" asChild className="relative" aria-label={`Cart (${count} items)`}>
        <Link href="/cart">
          <ShoppingCart className="size-5" />
          {count > 0 && (
            <span key={count} className="bg-primary text-primary-foreground animate-pop absolute top-0.5 right-0.5 grid min-w-4 place-items-center rounded-full px-1 text-[10px] leading-4 font-semibold">
              {count}
            </span>
          )}
        </Link>
      </Button>
      <UserMenu user={user} />
    </>
  );
}
