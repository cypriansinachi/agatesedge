import { formatNaira } from "./money";

/**
 * Kinds of work engineers can offer. Kept in code (not the database) because the
 * list is short and each entry needs an icon and photo; services store the slug.
 * Photos live in public/images/services and are credited on /credits.
 */
export const SERVICE_CATEGORIES = [
  {
    slug: "electrical-installation",
    name: "Electrical installation & wiring",
    short: "Installation & wiring",
    icon: "PlugZap",
    description: "New wiring and rewiring, distribution boards, sockets, lighting points and changeover switches.",
  },
  {
    slug: "electrical-repairs",
    name: "Electrical repairs & fault finding",
    short: "Repairs & fault finding",
    icon: "Wrench",
    description: "Tripping breakers, dead sockets, burnt cables, earthing problems and electrical safety checks.",
  },
  {
    slug: "solar-inverter",
    name: "Solar & inverter installation",
    short: "Solar & inverters",
    icon: "SunMedium",
    description: "Load assessment, solar panels, inverters and battery banks, installed and maintained.",
  },
  {
    slug: "cctv-security",
    name: "CCTV & security systems",
    short: "CCTV & security",
    icon: "Cctv",
    description: "CCTV cameras and recorders, alarms, access control and remote viewing set-up.",
  },
  {
    slug: "networking-cabling",
    name: "Networking & structured cabling",
    short: "Networking & cabling",
    icon: "Network",
    description: "Office and home networks, Cat6 cabling, racks, Wi-Fi coverage and troubleshooting.",
  },
  {
    slug: "generator-services",
    name: "Generator servicing & repair",
    short: "Generator servicing",
    icon: "Fuel",
    description: "Routine servicing, repairs, automatic changeover (ATS) and generator installation.",
  },
  {
    slug: "air-conditioning",
    name: "Air-conditioner installation & repair",
    short: "Air-conditioning",
    icon: "AirVent",
    description: "Split and window units installed, serviced, regassed and repaired.",
  },
  {
    slug: "appliance-repair",
    name: "Appliance & electronics repair",
    short: "Appliance repair",
    icon: "Cpu",
    description: "TVs, sound systems, fridges, washing machines, inverters and circuit boards.",
  },
] as const;

export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];
export type ServiceCategorySlug = ServiceCategory["slug"];

export const SERVICE_CATEGORY_SLUGS = SERVICE_CATEGORIES.map((c) => c.slug) as [ServiceCategorySlug, ...ServiceCategorySlug[]];

export function getServiceCategory(slug: string): ServiceCategory | undefined {
  return SERVICE_CATEGORIES.find((c) => c.slug === slug);
}

export function serviceCategoryImage(slug: string) {
  return `/images/services/${slug}.webp`;
}

export const PRICE_TYPE_LABEL = {
  FIXED: "Fixed price",
  FROM: "Starting price",
  QUOTE: "Quote after assessment",
} as const;

/** "₦15,000 per point", "From ₦250,000" or "Quote on request". */
export function servicePriceLabel(service: { priceType: keyof typeof PRICE_TYPE_LABEL; priceKobo: number | null; priceUnit?: string | null }) {
  if (service.priceType === "QUOTE" || service.priceKobo == null) return "Quote on request";
  const unit = service.priceUnit ? ` ${service.priceUnit}` : "";
  return `${service.priceType === "FROM" ? "From " : ""}${formatNaira(service.priceKobo)}${unit}`;
}
