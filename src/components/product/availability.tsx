"use client";
import { Truck } from "lucide-react";
import type { Availability } from "@prisma/client";
import { useI18n } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

const dot: Record<Availability, string> = {
  IN_STOCK: "bg-success",
  LIMITED: "bg-warning",
  ON_ORDER: "bg-info",
  OUT_OF_STOCK: "bg-danger",
};
const text: Record<Availability, string> = {
  IN_STOCK: "text-success",
  LIMITED: "text-warning",
  ON_ORDER: "text-info",
  OUT_OF_STOCK: "text-danger",
};

export function AvailabilityLabel({ value, className }: { value: Availability; className?: string }) {
  const { d } = useI18n();
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm font-semibold", text[value], className)}>
      <span className={cn("h-2 w-2 rounded-full", dot[value])} aria-hidden />
      {d.availability[value]}
    </span>
  );
}

export function DeliveryEstimate({ min, max, short, className }: { min: number | null; max: number | null; short?: boolean; className?: string }) {
  const { d } = useI18n();
  if (min === null || max === null) return null;
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs text-muted", className)}>
      <Truck className="h-3.5 w-3.5" aria-hidden />
      {fmt(short ? d.availability.deliveryShort : d.availability.delivery, { min, max })}
    </span>
  );
}
