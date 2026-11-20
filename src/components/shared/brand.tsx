import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Agatesedge brand mark, redrawn as SVG from the company logo:
 * a house roof with chimney and a hanging light bulb with red rays.
 * Uses `currentColor` for the blue parts so it adapts to light/dark themes.
 */
export function BrandMark({
  className,
  title = "Agatesedge",
  mono = false,
}: {
  className?: string;
  title?: string;
  /** Single colour (currentColor), e.g. for watermarks. */
  mono?: boolean;
}) {
  const accent = mono ? "currentColor" : "var(--brand-red)";
  return (
    <svg viewBox="0 0 64 56" role="img" aria-label={title} className={cn("text-primary", className)} fill="none">
      {/* roof + chimney */}
      <path d="M5 31 32 8l27 23" stroke="currentColor" strokeWidth="6" strokeLinejoin="miter" />
      <path d="M11.5 23.4V9.5h7.2v7.8" fill="currentColor" />
      {/* bulb base + glass */}
      <rect x="28.3" y="17.5" width="7.4" height="6.5" rx="1.4" fill="currentColor" />
      <path
        d="M28.6 24c0 3-6.6 5.4-6.6 12.2a10 10 0 0 0 20 0C42 29.4 35.4 27 35.4 24Z"
        fill="currentColor"
      />
      {/* filament */}
      <path d="M28 37.5l1.6-2.4 1.6 2.4 1.6-2.4 1.6 2.4 1.6-2.4" stroke={mono ? "transparent" : accent} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      {/* light rays */}
      <g stroke={accent} strokeWidth="2.2" strokeLinecap="round">
        <path d="M17.5 31.5 14 30.5" />
        <path d="M46.5 31.5 50 30.5" />
        <path d="M18.5 41.5 15.3 43.6" />
        <path d="M45.5 41.5 48.7 43.6" />
        <path d="M25 49 23.6 52.4" />
        <path d="M39 49l1.4 3.4" />
        <path d="M32 50.5v3.5" />
      </g>
    </svg>
  );
}

/** Mark + wordmark. `tagline` shows the red descriptor under the name. */
export function Logo({
  className,
  href = "/",
  tagline = true,
}: {
  className?: string;
  href?: string;
  tagline?: boolean;
}) {
  return (
    <Link href={href} className={cn("group flex items-center gap-2", className)} aria-label="Agatesedge home">
      <BrandMark className="h-9 w-10 shrink-0" />
      <span className="flex flex-col leading-none">
        <span className="font-heading text-primary text-[1.15rem] font-extrabold tracking-tight uppercase">Agatesedge</span>
        {tagline && (
          <span className="text-brand-red mt-0.5 text-[0.62rem] font-semibold tracking-wide whitespace-nowrap italic max-sm:hidden">
            Electrical &amp; Electronics Marketplace
          </span>
        )}
      </span>
    </Link>
  );
}
