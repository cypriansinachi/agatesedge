import { AirVent, Cctv, Cpu, Fuel, type LucideIcon, Network, PlugZap, SunMedium, Wrench } from "lucide-react";
import { getServiceCategory } from "@/lib/service-categories";

const ICONS: Record<string, LucideIcon> = { PlugZap, Wrench, SunMedium, Cctv, Network, Fuel, AirVent, Cpu };

export function ServiceCategoryIcon({ slug, className }: { slug: string; className?: string }) {
  const Icon = ICONS[getServiceCategory(slug)?.icon ?? ""] ?? Wrench;
  return <Icon className={className} />;
}
