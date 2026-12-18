import "server-only";
// INTERNAL — admin & order processing only. Never import from storefront components.
import { db } from "../db";
import { num, round3 } from "../money";
import { getSettings } from "../settings";
import { offerInclude, toOfferInput } from "../pricing/service";
import { priceOf } from "../catalog/queries";
import { rankOffers } from "./ranking";

export async function rankedOffersForProduct(productId: string, qtyNeeded = 1) {
  const [settings, product] = await Promise.all([
    getSettings(),
    db.product.findUnique({
      where: { id: productId },
      select: { id: true, sellingPrice: true, priceOverride: true, promoPrice: true, promoStartsAt: true, promoEndsAt: true, offers: { include: offerInclude } },
    }),
  ]);
  if (!product) return { sellingPrice: null, offers: [] };
  const sellingPrice = priceOf(product).price;
  const ranked = rankOffers(product.offers.map(toOfferInput), settings.selectionWeights, { staleAfterHours: settings.staleAfterHours, qtyNeeded });
  return {
    sellingPrice,
    offers: ranked.map((o, i) => ({
      id: o.id,
      supplierId: o.raw.supplierId,
      supplierName: o.raw.supplier.name,
      supplierIsDemo: o.raw.supplier.isDemo,
      supplierSku: o.raw.supplierSku,
      supplierProductName: o.raw.supplierProductName,
      purchasePrice: o.purchasePrice,
      stockQty: o.stockQty,
      deliveryDays: o.effectiveDeliveryDays,
      stockUpdatedAt: o.stockUpdatedAt,
      isAvailable: o.isAvailable,
      isStale: o.isStale,
      eligible: o.eligible,
      score: o.score,
      recommended: i === 0 && o.eligible,
      matchMethod: o.raw.matchMethod,
      profit: sellingPrice !== null ? round3(sellingPrice - o.purchasePrice) : null,
      marginPercent: sellingPrice ? round3(((sellingPrice - o.purchasePrice) / sellingPrice) * 100) : null,
    })),
  };
}

export type RankedOfferView = Awaited<ReturnType<typeof rankedOffersForProduct>>["offers"][number];

export async function recommendedOffer(productId: string, qty: number) {
  const r = await rankedOffersForProduct(productId, qty);
  return r.offers.find((o) => o.recommended) ?? null;
}

export function orderProfit(items: { quantity: number; unitPrice: unknown; unitCost: unknown }[]) {
  let revenue = 0;
  let cost = 0;
  let complete = true;
  for (const it of items) {
    revenue += num(it.unitPrice as number) * it.quantity;
    if (it.unitCost === null || it.unitCost === undefined) complete = false;
    else cost += num(it.unitCost as number) * it.quantity;
  }
  return { revenue: round3(revenue), cost: round3(cost), profit: complete ? round3(revenue - cost) : null };
}
