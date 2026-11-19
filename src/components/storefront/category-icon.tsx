import {
  BatteryCharging,
  Cable,
  Network,
  PlugZap,
  Camera,
  Cpu,
  Gamepad2,
  Headphones,
  House,
  Laptop,
  type LucideIcon,
  Package,
  Smartphone,
  Tv,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  Smartphone,
  Laptop,
  Headphones,
  Tv,
  Gamepad2,
  Camera,
  House,
  BatteryCharging,
  Cpu,
  PlugZap,
  Network,
  Cable,
};

export function CategoryIcon({ name, className }: { name?: string | null; className?: string }) {
  const Icon = (name && ICONS[name]) || Package;
  return <Icon className={className} />;
}
