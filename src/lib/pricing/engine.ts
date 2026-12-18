// Pure pricing functions — no database access, fully unit-tested (tests/pricing.test.ts).
import { round3 } from "../money";

export type PricingScope = "GLOBAL" | "CATEGORY" | "BRAND" | "PRODUCT";

export type RuleInput = {
  id: string;
  name: string;
  scope: PricingScope;
  categoryId?: string | null;
  partBrandId?: string | null;
  productId?: string | null;
  markupPercent: number;
  fixedMarkup: number;
  minMarginPercent?: number | null;
  minProfitAmount?: number | null;
  roundTo?: number | null;
  isActive?: boolean;
};

export type PriceResult = { price: number; profit: number; marginPercent: number; ruleId: string | null };

/** Default used when no rule exists at all (should not happen: the seed creates a global rule). */
export const FALLBACK_RULE: RuleInput = {
  id: "fallback",
  name: "Fallback 25%",
  scope: "GLOBAL",
  markupPercent: 25,
  fixedMarkup: 0,
};

/**
 * Pick the most specific active rule: PRODUCT > BRAND > CATEGORY (deepest category first) > GLOBAL.
 * categoryPath = [leafCategoryId, parentId, grandParentId…]
 */
export function selectRule(
  rules: RuleInput[],
  target: { productId: string; partBrandId?: string | null; categoryPath: string[] },
): RuleInput {
  const active = rules.filter((r) => r.isActive !== false);
  const byProduct = active.find((r) => r.scope === "PRODUCT" && r.productId === target.productId);
  if (byProduct) return byProduct;
  if (target.partBrandId) {
    const byBrand = active.find((r) => r.scope === "BRAND" && r.partBrandId === target.partBrandId);
    if (byBrand) return byBrand;
  }
  for (const catId of target.categoryPath) {
    const byCat = active.find((r) => r.scope === "CATEGORY" && r.categoryId === catId);
    if (byCat) return byCat;
  }
  return active.find((r) => r.scope === "GLOBAL") ?? FALLBACK_RULE;
}

/** Apply one rule to a purchase price. */
export function computeSellingPrice(cost: number, rule: RuleInput): PriceResult {
  let price = cost * (1 + (rule.markupPercent || 0) / 100) + (rule.fixedMarkup || 0);
  if (rule.minProfitAmount && price - cost < rule.minProfitAmount) price = cost + rule.minProfitAmount;
  if (rule.minMarginPercent && rule.minMarginPercent > 0 && rule.minMarginPercent < 100) {
    const minPrice = cost / (1 - rule.minMarginPercent / 100);
    if (price < minPrice) price = minPrice;
  }
  if (rule.roundTo && rule.roundTo > 0) {
    // round up to the next step, with a small epsilon so 125.000 stays 125.000
    price = Math.ceil(price / rule.roundTo - 1e-9) * rule.roundTo;
  }
  price = round3(price);
  const profit = round3(price - cost);
  return { price, profit, marginPercent: price > 0 ? round3((profit / price) * 100) : 0, ruleId: rule.id === "fallback" ? null : rule.id };
}

/** The price the customer pays right now: manual override > active promotion > computed price. */
export function customerPrice(
  p: { sellingPrice: number | null; priceOverride: number | null; promoPrice: number | null; promoStartsAt: Date | null; promoEndsAt: Date | null },
  now = new Date(),
): { price: number | null; regularPrice: number | null; onPromo: boolean } {
  const regular = p.priceOverride ?? p.sellingPrice;
  const promoActive =
    p.promoPrice !== null &&
    p.promoPrice > 0 &&
    (!p.promoStartsAt || p.promoStartsAt <= now) &&
    (!p.promoEndsAt || p.promoEndsAt >= now) &&
    (regular === null || p.promoPrice < regular);
  if (promoActive) return { price: p.promoPrice, regularPrice: regular, onPromo: true };
  return { price: regular, regularPrice: null, onPromo: false };
}
