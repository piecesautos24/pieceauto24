"use client";
import { useI18n } from "@/lib/i18n/client";
import { formatPrice } from "@/lib/money";
import { cn } from "@/lib/utils";

export function Price({ price, regularPrice, size = "md", className }: { price: number | null; regularPrice?: number | null; size?: "sm" | "md" | "lg"; className?: string }) {
  const { locale } = useI18n();
  return (
    <div className={cn("flex flex-wrap items-baseline gap-x-2", className)}>
      <span className={cn("font-extrabold tabular", size === "lg" ? "text-3xl" : size === "md" ? "text-xl" : "text-base", regularPrice && "text-brand")}>
        {formatPrice(price, locale)}
      </span>
      {regularPrice ? <span className="text-sm text-muted line-through tabular">{formatPrice(regularPrice, locale)}</span> : null}
    </div>
  );
}
