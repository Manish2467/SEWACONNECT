import {
  AirVent,
  Bug,
  Car,
  Flower2,
  Hammer,
  Laptop,
  type LucideIcon,
  PaintRoller,
  Refrigerator,
  Sparkles,
  Truck,
  Wrench,
  Zap,
} from "lucide-react";

/**
 * Categories store a Lucide icon name (admin-editable). Only icons in this
 * allowlist are rendered, keeping the bundle small; unknown names fall back.
 */
const ICONS: Record<string, LucideIcon> = {
  zap: Zap,
  wrench: Wrench,
  sparkles: Sparkles,
  "air-vent": AirVent,
  hammer: Hammer,
  "paint-roller": PaintRoller,
  car: Car,
  refrigerator: Refrigerator,
  laptop: Laptop,
  bug: Bug,
  truck: Truck,
  "flower-2": Flower2,
};

export function CategoryIcon({ name, className }: { name: string | null; className?: string }) {
  const Icon = (name && ICONS[name]) || Wrench;
  return <Icon className={className} aria-hidden="true" />;
}
