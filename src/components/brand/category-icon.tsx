import { Armchair, Battery, Car, CircleDot, Cog, Disc3, Filter, Fuel, LifeBuoy, MoveVertical, Package, Settings2, Thermometer, Wind } from "lucide-react";
import { cn } from "@/lib/utils";

const map = {
  engine: Cog,
  brakes: Disc3,
  suspension: MoveVertical,
  transmission: Settings2,
  electrical: Battery,
  cooling: Thermometer,
  exhaust: Wind,
  body: Car,
  interior: Armchair,
  filters: Filter,
  fuel: Fuel,
  clutch: CircleDot,
  wheels: LifeBuoy,
} as const;

export function CategoryIcon({ icon, className }: { icon?: string | null; className?: string }) {
  const Icon = (icon && map[icon as keyof typeof map]) || Package;
  return <Icon className={cn("h-6 w-6", className)} strokeWidth={1.75} />;
}

export const CATEGORY_ICON_KEYS = Object.keys(map);
