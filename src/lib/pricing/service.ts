import "server-only";
import { db } from "../db";
import { num } from "../money";
import { getSettings, type AppSettings } from "../settings";
import { computeSellingPrice, selectRule, type RuleInput } from "./engine";
import { deriveAvailability, rankOffers, type OfferInput } from "../sourcing/ranking";
import type { Prisma } from "@prisma/client";

export async function loadRules(): Promise<RuleInput[]> {
  const rules = await db.pricingRule.findMany({ where: { isActive: true } });
  return rules.map((r) => ({
    id: r.id,
    name: r.name,
    scope: r.scope,
    categoryId: r.categoryId,
    partBrandId: r.partBrandId,
    productId: r.productId,
    markupPercent: num(r.markupPercent),
    fixedMarkup: num(r.fixedMarkup),
    minMarginPercent: r.minMarginPercent === null ? null : num(r.minMarginPercent),
    minProfitAmount: r.minProfitAmount === null ? null : num(r.minProfitAmount),
    roundTo: r.roundTo === null ? null : num(r.roundTo),
    isActive: r.isActive,
  }));
}

/** categoryId → [id, parentId, …] */
export async function loadCategoryPaths(): Promise<Map<string, string[]>> {
  const cats = await db.category.findMany({ select: { id: true, parentId: true } });
  const parent = new Map(cats.map((c) => [c.id, c.parentId]));
  const paths = new Map<string, string[]>();
  for (const c of cats) {
    const path: string[] = [];
    let cur: string | null | undefined = c.id;
    while (cur && path.length < 10) {
      path.push(cur);
      cur = parent.get(cur);
    }
    paths.set(c.id, path);
  }
  return paths;
}

export const offerInclude = {
  supplier: { select: { id: true, name: true, status: true, reliabilityScore: true, defaultDeliveryDays: true, isDemo: true } },
} satisfies Prisma.SupplierOfferInclude;

export type OfferWithSupplier = Prisma.SupplierOfferGetPayload<{ include: typeof offerInclude }>;

export function toOfferInput(o: OfferWithSupplier): OfferInput & { raw: OfferWithSupplier } {
  return {
    id: o.id,
    purchasePrice: num(o.purchasePrice),
    stockQty: o.stockQty,
    deliveryDays: o.deliveryDays,
    supplierDefaultDeliveryDays: o.supplier.defaultDeliveryDays,
    reliability: o.supplier.reliabilityScore,
    stockUpdatedAt: o.stockUpdatedAt,
    isAvailable: o.isAvailable,
    supplierActive: o.supplier.status === "ACTIVE",
    raw: o,
  };
}

type Ctx = { rules: RuleInput[]; paths: Map<string, string[]>; settings: AppSettings };

async function context(): Promise<Ctx> {
  const [rules, paths, settings] = await Promise.all([loadRules(), loadCategoryPaths(), getSettings()]);
  return { rules, paths, settings };
}

/**
 * Recompute a product's customer price + availability from its supplier offers.
 * The reference offer is the best-ranked eligible offer (not simply the cheapest).
 * A manual priceOverride is preserved (customerPrice() gives it precedence).
 */
export async function repriceProduct(productId: string, ctx?: Ctx) {
  const c = ctx ?? (await context());
  const product = await db.product.findUnique({
    where: { id: productId },
    include: { offers: { include: offerInclude } },
  });
  if (!product) return null;
  const inputs = product.offers.map(toOfferInput);
  const ranked = rankOffers(inputs, c.settings.selectionWeights, { staleAfterHours: c.settings.staleAfterHours });
  const avail = deriveAvailability(inputs, {
    staleAfterHours: c.settings.staleAfterHours,
    limitedThreshold: c.settings.limitedStockThreshold,
  });
  // Reference: best eligible offer; otherwise cheapest still-listed offer (keeps a price for "on order").
  const reference =
    ranked.find((o) => o.eligible) ??
    [...inputs].filter((o) => o.isAvailable && o.purchasePrice > 0).sort((a, b) => a.purchasePrice - b.purchasePrice)[0];
  let sellingPrice: number | null = product.sellingPrice === null ? null : num(product.sellingPrice);
  if (reference) {
    const rule = selectRule(c.rules, {
      productId: product.id,
      partBrandId: product.partBrandId,
      categoryPath: product.categoryId ? c.paths.get(product.categoryId) ?? [] : [],
    });
    sellingPrice = computeSellingPrice(reference.purchasePrice, rule).price;
  }
  return db.product.update({
    where: { id: product.id },
    data: {
      sellingPrice,
      availability: avail.availability,
      deliveryDaysMin: avail.deliveryDaysMin,
      deliveryDaysMax: avail.deliveryDaysMax,
      referenceOfferId: reference?.id ?? null,
      pricedAt: new Date(),
    },
  });
}

export async function repriceProducts(ids: string[]) {
  const ctx = await context();
  let n = 0;
  for (const id of ids) {
    if (await repriceProduct(id, ctx)) n++;
  }
  return n;
}

export async function repriceAll() {
  const ids = (await db.product.findMany({ select: { id: true } })).map((p) => p.id);
  return repriceProducts(ids);
}

/** Rule that applies to a product — for admin display. */
export async function ruleForProduct(product: { id: string; partBrandId: string | null; categoryId: string | null }) {
  const c = await context();
  return selectRule(c.rules, {
    productId: product.id,
    partBrandId: product.partBrandId,
    categoryPath: product.categoryId ? c.paths.get(product.categoryId) ?? [] : [],
  });
}
