import { Lock, ShieldCheck, Truck } from "lucide-react";
import Link from "next/link";
import { Logo } from "../shared/misc";

export function SiteFooter() {
  return (
    <footer className="bg-muted/40 mt-16 border-t">
      <div aria-hidden className="from-primary via-brand-red h-1 bg-gradient-to-r to-transparent" />
      <div className="container-page grid gap-10 py-12 md:grid-cols-4">
        <div className="space-y-3">
          <Logo />
          <p className="text-muted-foreground text-sm">
            Electrical supplies, networking gear and electronics from verified Nigerian vendors — one cart, one secure checkout.
            A marketplace by Agatesedge Electrical &amp; Construction Engineering.
          </p>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold">Shop</h3>
          <ul className="text-muted-foreground space-y-2 text-sm">
            <li><Link href="/category/electrical" className="hover:text-foreground">Electrical Supplies</Link></li>
            <li><Link href="/category/computer-networking" className="hover:text-foreground">Computer Networking</Link></li>
            <li><Link href="/category/phones-tablets" className="hover:text-foreground">Phones & Tablets</Link></li>
            <li><Link href="/category/laptops-computers" className="hover:text-foreground">Laptops & Computers</Link></li>
            <li><Link href="/category/accessories" className="hover:text-foreground">Accessories</Link></li>
            <li><Link href="/category/power-energy" className="hover:text-foreground">Power & Solar</Link></li>
            <li><Link href="/category/electronic-components" className="hover:text-foreground">Electronic Components</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold">Sell</h3>
          <ul className="text-muted-foreground space-y-2 text-sm">
            <li><Link href="/sell" className="hover:text-foreground">Become a vendor</Link></li>
            <li><Link href="/vendor" className="hover:text-foreground">Vendor dashboard</Link></li>
          </ul>
        </div>
        <div className="space-y-3 text-sm">
          <h3 className="font-semibold">Why Agatesedge</h3>
          <p className="text-muted-foreground flex items-center gap-2"><ShieldCheck className="size-4" /> Verified vendors only</p>
          <p className="text-muted-foreground flex items-center gap-2"><Lock className="size-4" /> Payments secured by Flutterwave</p>
          <p className="text-muted-foreground flex items-center gap-2"><Truck className="size-4" /> Nationwide delivery</p>
        </div>
      </div>
      <div className="text-muted-foreground border-t py-6 text-center text-xs">
        © 2026 Agatesedge · Integrated E-Commerce Marketplace & Vendor Management System
      </div>
    </footer>
  );
}
