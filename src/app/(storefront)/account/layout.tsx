import { Suspense } from "react";
import { AccountNav } from "@/components/storefront/account-nav";

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="container-page grid grid-cols-1 gap-8 py-8 md:grid-cols-[200px_1fr]">
      <aside className="min-w-0">
        <p className="text-muted-foreground mb-2 hidden px-3 text-xs font-medium tracking-wide uppercase md:block">My account</p>
        <Suspense fallback={<AccountNav static />}>
          <AccountNav />
        </Suspense>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
