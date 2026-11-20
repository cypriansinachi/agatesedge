import { cacheLife } from "next/cache";
import Link from "next/link";
import { Logo } from "../shared/misc";

const COLUMNS = [
  {
    title: "Shop",
    links: [
      { href: "/category/electrical", label: "Electrical supplies" },
      { href: "/category/computer-networking", label: "Computer networking" },
      { href: "/category/power-energy", label: "Power and solar" },
      { href: "/category/phones-tablets", label: "Phones and tablets" },
      { href: "/category/laptops-computers", label: "Laptops and computers" },
      { href: "/category/accessories", label: "Accessories" },
      { href: "/category/electronic-components", label: "Electronic components" },
    ],
  },
  {
    title: "Your account",
    links: [
      { href: "/account/orders", label: "Orders and tracking" },
      { href: "/account/wishlist", label: "Wishlist" },
      { href: "/account/addresses", label: "Delivery addresses" },
      { href: "/cart", label: "Cart" },
    ],
  },
  {
    title: "Sellers",
    links: [
      { href: "/sell", label: "Sell on Agatesedge" },
      { href: "/vendor", label: "Vendor dashboard" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="bg-muted/40 mt-16 border-t">
      <div className="container-page grid grid-cols-1 gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="max-w-sm space-y-3">
          <Logo />
          <p className="text-muted-foreground text-sm leading-relaxed">
            An online marketplace run by Agatesedge Electrical &amp; Construction Engineering. Buy electrical supplies, networking
            equipment and electronics from approved sellers across Nigeria.
          </p>
        </div>
        {COLUMNS.map((col) => (
          <div key={col.title}>
            <h3 className="mb-3 text-sm font-semibold">{col.title}</h3>
            <ul className="text-muted-foreground space-y-2 text-sm">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-foreground hover:underline">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t">
        <div className="container-page text-muted-foreground flex flex-col gap-2 py-5 text-xs sm:flex-row sm:items-center sm:justify-between">
          <p>© <CopyrightYear /> Agatesedge Electrical &amp; Construction Engineering</p>
          <p className="flex flex-wrap gap-x-4 gap-y-1">
            <span>Payments processed by Flutterwave</span>
            <Link href="/credits" className="hover:text-foreground hover:underline">
              Image credits
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}

/** The current year; cached so the footer can still be prerendered. */
async function CopyrightYear() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}
