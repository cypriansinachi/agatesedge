import { FlaskConical } from "lucide-react";
import { SiteFooter } from "@/components/storefront/site-footer";
import { paymentsSimulated } from "@/lib/env";
import { SiteHeader } from "@/components/storefront/site-header";

export default function StorefrontLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {paymentsSimulated() && (
        <div className="bg-amber-100 px-4 py-1.5 text-center text-xs font-medium text-amber-900 dark:bg-amber-500/15 dark:text-amber-200">
          <FlaskConical className="mr-1 inline size-3.5 align-[-2px]" />
          Test mode — payments are simulated and no real money is charged.
        </div>
      )}
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </>
  );
}
