"use client";
import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import type { ProductCard as Card } from "@/lib/catalog/queries";
import { useI18n } from "@/lib/i18n/client";
import { Badge } from "@/components/ui/misc";
import { AvailabilityLabel, DeliveryEstimate } from "./availability";
import { Price } from "./price";
import { ProductImage } from "./product-image";
import { AddToCartButton } from "./add-to-cart";

export function ProductCard({ p }: { p: Card }) {
  const { d } = useI18n();
  const ref = p.oemRef ?? p.mpn;
  return (
    <article className="group flex flex-col overflow-hidden rounded-lg border border-border bg-card transition-colors hover:border-fg/30">
      <Link href={`/p/${p.slug}`} className="relative block aspect-[4/3] border-b border-border">
        <ProductImage src={p.image} alt={p.name} icon={p.icon} />
        <div className="absolute start-2 top-2 flex flex-col items-start gap-1">
          {p.onPromo && <Badge tone="brand">{d.product.promo}</Badge>}
          {p.condition !== "NEW" && <Badge tone="neutral">{d.catalog[`condition_${p.condition}`]}</Badge>}
        </div>
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
        {p.brand && <p className="text-xs font-bold uppercase tracking-wide text-muted">{p.brand}</p>}
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug">
          <Link href={`/p/${p.slug}`} className="hover:text-brand">{p.name}</Link>
        </h3>
        {ref && (
          <p className="truncate text-xs text-muted" dir="ltr" style={{ textAlign: "start" }}>
            {p.oemRef ? d.product.oemRef : d.product.mpn}: <span className="font-mono">{ref}</span>
          </p>
        )}
        {p.compatible === true && (
          <p className="flex items-center gap-1 text-xs font-semibold text-success"><BadgeCheck className="h-4 w-4" />{d.catalog.compatibleWith}</p>
        )}
        {p.compatible === false && <p className="text-xs text-warning">{d.catalog.checkCompatibility}</p>}
        <div className="mt-auto space-y-1.5 pt-2">
          <Price price={p.price} regularPrice={p.regularPrice} />
          <AvailabilityLabel value={p.availability} />
          {p.availability !== "OUT_OF_STOCK" && <DeliveryEstimate min={p.deliveryDaysMin} max={p.deliveryDaysMax} className="flex" />}
        </div>
        <AddToCartButton productId={p.id} disabled={p.availability === "OUT_OF_STOCK" || p.price === null} size="sm" className="mt-2" />
      </div>
    </article>
  );
}

export function ProductGrid({ items, className }: { items: Card[]; className?: string }) {
  return (
    <div className={className ?? "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4"}>
      {items.map((p) => <ProductCard key={p.id} p={p} />)}
    </div>
  );
}
