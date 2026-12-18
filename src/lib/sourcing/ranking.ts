// Pure supplier-offer ranking and availability derivation (tests/ranking.test.ts).

export type SelectionWeights = { price: number; stock: number; delivery: number; reliability: number; freshness: number };
export const DEFAULT_WEIGHTS: SelectionWeights = { price: 40, stock: 20, delivery: 20, reliability: 15, freshness: 5 };

export type OfferInput = {
  id: string;
  purchasePrice: number;
  stockQty: number;
  deliveryDays: number | null;
  supplierDefaultDeliveryDays: number;
  reliability: number; // 0-100
  stockUpdatedAt: Date;
  isAvailable: boolean;
  supplierActive: boolean;
};

export type RankedOffer<T extends OfferInput> = T & {
  score: number;
  isStale: boolean;
  eligible: boolean;
  ageHours: number;
  effectiveDeliveryDays: number;
};

export function isStale(updatedAt: Date, staleAfterHours: number, now = new Date()): boolean {
  return now.getTime() - updatedAt.getTime() > staleAfterHours * 3600_000;
}

/**
 * Score every offer (0-100) and sort best first. Ineligible offers (supplier inactive, offer missing
 * from the last sync, not enough stock) score 0 and come last. Stale offers stay eligible but are
 * penalised by the freshness weight — they must be verified before the order is confirmed.
 */
export function rankOffers<T extends OfferInput>(
  offers: T[],
  weights: SelectionWeights,
  opts: { staleAfterHours: number; qtyNeeded?: number; now?: Date },
): RankedOffer<T>[] {
  const now = opts.now ?? new Date();
  const qty = Math.max(1, opts.qtyNeeded ?? 1);
  const enriched = offers.map((o) => {
    const ageHours = (now.getTime() - o.stockUpdatedAt.getTime()) / 3600_000;
    return {
      ...o,
      ageHours,
      isStale: ageHours > opts.staleAfterHours,
      eligible: o.supplierActive && o.isAvailable && o.stockQty >= qty && o.purchasePrice > 0,
      effectiveDeliveryDays: o.deliveryDays ?? o.supplierDefaultDeliveryDays,
      score: 0,
    };
  });
  const eligible = enriched.filter((o) => o.eligible);
  if (eligible.length) {
    const minPrice = Math.min(...eligible.map((o) => o.purchasePrice));
    const minDays = Math.min(...eligible.map((o) => o.effectiveDeliveryDays));
    const total = weights.price + weights.stock + weights.delivery + weights.reliability + weights.freshness || 1;
    for (const o of eligible) {
      const sPrice = minPrice / o.purchasePrice;
      const sStock = Math.min(o.stockQty / (qty * 5), 1);
      const sDelivery = (1 + minDays) / (1 + o.effectiveDeliveryDays);
      const sRel = Math.max(0, Math.min(o.reliability, 100)) / 100;
      const sFresh = o.isStale ? Math.max(0, 1 - o.ageHours / (opts.staleAfterHours * 4)) * 0.5 : 1;
      o.score =
        Math.round(
          ((weights.price * sPrice +
            weights.stock * sStock +
            weights.delivery * sDelivery +
            weights.reliability * sRel +
            weights.freshness * sFresh) /
            total) *
            1000,
        ) / 10;
    }
  }
  return enriched.sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.score - a.score || a.purchasePrice - b.purchasePrice);
}

export type AvailabilityValue = "IN_STOCK" | "LIMITED" | "ON_ORDER" | "OUT_OF_STOCK";

/**
 * Customer-facing availability. Only FRESH supplier stock can be shown as "In stock"/"Limited".
 * Stale stock is shown as "Available on order" (it will be verified before confirmation).
 */
export function deriveAvailability(
  offers: OfferInput[],
  opts: { staleAfterHours: number; limitedThreshold: number; now?: Date },
): { availability: AvailabilityValue; deliveryDaysMin: number | null; deliveryDaysMax: number | null } {
  const now = opts.now ?? new Date();
  const usable = offers.filter((o) => o.supplierActive && o.isAvailable && o.stockQty > 0 && o.purchasePrice > 0);
  const fresh = usable.filter((o) => !isStale(o.stockUpdatedAt, opts.staleAfterHours, now));
  const days = (list: OfferInput[]) => list.map((o) => o.deliveryDays ?? o.supplierDefaultDeliveryDays);
  if (fresh.length) {
    const qty = fresh.reduce((s, o) => s + o.stockQty, 0);
    const d = days(fresh);
    return {
      availability: qty > opts.limitedThreshold ? "IN_STOCK" : "LIMITED",
      deliveryDaysMin: Math.max(1, Math.min(...d)),
      deliveryDaysMax: Math.max(2, Math.min(...d) + 2),
    };
  }
  if (usable.length) {
    const d = days(usable);
    return { availability: "ON_ORDER", deliveryDaysMin: Math.min(...d) + 2, deliveryDaysMax: Math.min(...d) + 7 };
  }
  return { availability: "OUT_OF_STOCK", deliveryDaysMin: null, deliveryDaysMax: null };
}
