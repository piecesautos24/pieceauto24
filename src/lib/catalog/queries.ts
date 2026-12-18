import "server-only";
// Storefront queries. RULE: never select SupplierOffer, Supplier, purchase prices or margins here.
// Every function returns plain customer-safe DTOs.
import { cookies } from "next/headers";
import { cache } from "react";
import type { Availability, Prisma, ProductCondition } from "@prisma/client";
import { db } from "../db";
import { num } from "../money";
import { normalizeRef } from "../refs";
import { customerPrice } from "../pricing/engine";
import { localized, type Locale } from "../i18n/config";

export const VEHICLE_COOKIE = "pa24_vehicle";

// ───────────────────────────── Product card DTO ─────────────────────────────

export const cardSelect = {
  id: true,
  slug: true,
  nameFr: true,
  nameAr: true,
  nameEn: true,
  condition: true,
  sellingPrice: true,
  priceOverride: true,
  promoPrice: true,
  promoStartsAt: true,
  promoEndsAt: true,
  availability: true,
  deliveryDaysMin: true,
  deliveryDaysMax: true,
  partBrand: { select: { name: true } },
  category: { select: { icon: true, parent: { select: { icon: true } } } },
  images: { select: { url: true, alt: true }, orderBy: { sortOrder: "asc" }, take: 1 },
  references: { select: { type: true, value: true }, where: { type: { in: ["OEM", "MANUFACTURER"] } } },
} satisfies Prisma.ProductSelect;

type CardRow = Prisma.ProductGetPayload<{ select: typeof cardSelect }>;

export type ProductCard = {
  id: string;
  slug: string;
  name: string;
  brand: string | null;
  oemRef: string | null;
  mpn: string | null;
  image: string | null;
  icon: string | null;
  price: number | null;
  regularPrice: number | null;
  onPromo: boolean;
  availability: Availability;
  deliveryDaysMin: number | null;
  deliveryDaysMax: number | null;
  condition: ProductCondition;
  /** true = verified fit for the selected vehicle; false = fits other vehicles only; null = no vehicle / universal */
  compatible: boolean | null;
};

export function priceOf(p: Pick<CardRow, "sellingPrice" | "priceOverride" | "promoPrice" | "promoStartsAt" | "promoEndsAt">) {
  return customerPrice({
    sellingPrice: p.sellingPrice === null ? null : num(p.sellingPrice),
    priceOverride: p.priceOverride === null ? null : num(p.priceOverride),
    promoPrice: p.promoPrice === null ? null : num(p.promoPrice),
    promoStartsAt: p.promoStartsAt,
    promoEndsAt: p.promoEndsAt,
  });
}

export function toCard(p: CardRow, locale: Locale, compatible: boolean | null = null): ProductCard {
  const pr = priceOf(p);
  return {
    id: p.id,
    slug: p.slug,
    name: localized(p, "name", locale),
    brand: p.partBrand?.name ?? null,
    oemRef: p.references.find((r) => r.type === "OEM")?.value ?? null,
    mpn: p.references.find((r) => r.type === "MANUFACTURER")?.value ?? null,
    image: p.images[0]?.url ?? null,
    icon: p.category?.parent?.icon ?? p.category?.icon ?? null,
    price: pr.price,
    regularPrice: pr.regularPrice,
    onPromo: pr.onPromo,
    availability: pr.price === null ? "OUT_OF_STOCK" : p.availability,
    deliveryDaysMin: p.deliveryDaysMin,
    deliveryDaysMax: p.deliveryDaysMax,
    condition: p.condition,
    compatible,
  };
}

/** Products a customer may see: active and priced. */
export const visibleWhere: Prisma.ProductWhereInput = {
  status: "ACTIVE",
  OR: [{ sellingPrice: { not: null } }, { priceOverride: { not: null } }],
};

// ───────────────────────────── Vehicle ─────────────────────────────

export type SelectedVehicle = {
  engineId: string;
  brand: string;
  brandSlug: string;
  model: string;
  modelSlug: string;
  engine: string;
  fuel: string;
  powerHp: number | null;
  yearFrom: number;
  yearTo: number | null;
  label: string;
};

export async function getEngineVehicle(engineId: string): Promise<SelectedVehicle | null> {
  const e = await db.engine.findUnique({ where: { id: engineId }, include: { model: { include: { brand: true } } } });
  if (!e) return null;
  return {
    engineId: e.id,
    brand: e.model.brand.name,
    brandSlug: e.model.brand.slug,
    model: e.model.name,
    modelSlug: e.model.slug,
    engine: e.name,
    fuel: e.fuel,
    powerHp: e.powerHp,
    yearFrom: e.yearFrom,
    yearTo: e.yearTo,
    label: `${e.model.brand.name} ${e.model.name} ${e.name}${e.powerHp ? ` ${e.powerHp}` : ""}`,
  };
}

export const getSelectedVehicle = cache(async (): Promise<SelectedVehicle | null> => {
  const id = (await cookies()).get(VEHICLE_COOKIE)?.value;
  return id ? getEngineVehicle(id) : null;
});

// ───────────────────────────── Categories ─────────────────────────────

export type CategoryNode = { id: string; slug: string; name: string; icon: string | null; children: CategoryNode[] };

export const getCategoryTree = cache(async (locale: Locale): Promise<CategoryNode[]> => {
  const cats = await db.category.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { nameFr: "asc" }] });
  const node = (c: (typeof cats)[number]): CategoryNode => ({
    id: c.id,
    slug: c.slug,
    name: localized(c, "name", locale),
    icon: c.icon,
    children: cats.filter((x) => x.parentId === c.id).map(node),
  });
  return cats.filter((c) => !c.parentId).map(node);
});

export async function categoryWithDescendants(slug: string): Promise<{ ids: string[]; category: { id: string; slug: string; nameFr: string; nameAr: string; nameEn: string; icon: string | null; parentId: string | null } } | null> {
  const category = await db.category.findUnique({ where: { slug }, select: { id: true, slug: true, nameFr: true, nameAr: true, nameEn: true, icon: true, parentId: true, isActive: true } });
  if (!category || !category.isActive) return null;
  const all = await db.category.findMany({ select: { id: true, parentId: true } });
  const ids = [category.id];
  for (let i = 0; i < ids.length; i++) all.filter((c) => c.parentId === ids[i]).forEach((c) => ids.push(c.id));
  return { ids, category };
}

// ───────────────────────────── Search ─────────────────────────────

export type SearchParams = {
  q?: string;
  category?: string;
  brands?: string[];
  min?: number;
  max?: number;
  availability?: Availability[];
  conditions?: ProductCondition[];
  sort?: "relevance" | "price_asc" | "price_desc" | "availability";
  page?: number;
  engineId?: string | null;
  allVehicles?: boolean; // ignore vehicle filter
};

const AVAIL_RANK: Record<Availability, number> = { IN_STOCK: 0, LIMITED: 1, ON_ORDER: 2, OUT_OF_STOCK: 3 };
export const PAGE_SIZE = 24;
const CANDIDATE_CAP = 3000;

export type SearchResult = {
  items: ProductCard[];
  total: number;
  page: number;
  pages: number;
  facets: { brands: { name: string; count: number }[]; priceMin: number; priceMax: number };
};

export async function searchProducts(params: SearchParams, locale: Locale): Promise<SearchResult> {
  const and: Prisma.ProductWhereInput[] = [visibleWhere];
  const q = params.q?.trim().slice(0, 100) ?? "";
  const normQ = normalizeRef(q);
  let refHitIds = new Set<string>();

  if (q) {
    if (normQ.length >= 3) {
      const refs = await db.productReference.findMany({ where: { normalized: { contains: normQ } }, select: { productId: true, normalized: true }, take: 500 });
      refHitIds = new Set(refs.map((r) => r.productId));
    }
    const words = q.split(/\s+/).filter((w) => w.length >= 2).slice(0, 6);
    const textMatch: Prisma.ProductWhereInput = {
      AND: words.map((w) => ({
        OR: [
          { nameFr: { contains: w, mode: "insensitive" } },
          { nameAr: { contains: w, mode: "insensitive" } },
          { nameEn: { contains: w, mode: "insensitive" } },
          { partBrand: { name: { contains: w, mode: "insensitive" } } },
          { category: { nameFr: { contains: w, mode: "insensitive" } } },
          { category: { nameAr: { contains: w, mode: "insensitive" } } },
          { category: { nameEn: { contains: w, mode: "insensitive" } } },
        ],
      })),
    };
    and.push({ OR: [...(words.length ? [textMatch] : []), ...(refHitIds.size ? [{ id: { in: [...refHitIds] } }] : [])] });
  }

  if (params.category) {
    const cat = await categoryWithDescendants(params.category);
    and.push({ categoryId: { in: cat?.ids ?? ["__none__"] } });
  }
  if (params.conditions?.length) and.push({ condition: { in: params.conditions } });
  if (params.engineId && !params.allVehicles) {
    // Verified fit for this vehicle, or universal parts (no fitment data at all).
    and.push({ OR: [{ compatibilities: { some: { engineId: params.engineId, verified: true } } }, { compatibilities: { none: {} } }] });
  }

  // Base candidate set (without brand/price/availability filters) → facets
  const candidates = await db.product.findMany({
    where: { AND: and },
    select: {
      id: true,
      salesCount: true,
      createdAt: true,
      availability: true,
      sellingPrice: true,
      priceOverride: true,
      promoPrice: true,
      promoStartsAt: true,
      promoEndsAt: true,
      partBrand: { select: { name: true } },
      nameFr: true,
    },
    take: CANDIDATE_CAP,
  });
  const rows = candidates
    .map((c) => ({ ...c, price: priceOf(c).price }))
    .filter((c): c is typeof c & { price: number } => c.price !== null);

  const brandCounts = new Map<string, number>();
  rows.forEach((r) => r.partBrand && brandCounts.set(r.partBrand.name, (brandCounts.get(r.partBrand.name) ?? 0) + 1));
  const prices = rows.map((r) => r.price);

  let filtered = rows;
  if (params.brands?.length) filtered = filtered.filter((r) => r.partBrand && params.brands!.includes(r.partBrand.name));
  if (params.min !== undefined) filtered = filtered.filter((r) => r.price >= params.min!);
  if (params.max !== undefined) filtered = filtered.filter((r) => r.price <= params.max!);
  if (params.availability?.length) filtered = filtered.filter((r) => params.availability!.includes(r.availability));

  const lowerQ = q.toLowerCase();
  const relevance = (r: (typeof filtered)[number]) =>
    (refHitIds.has(r.id) ? 1000 : 0) + (lowerQ && r.nameFr.toLowerCase().startsWith(lowerQ) ? 100 : 0) + (r.availability === "OUT_OF_STOCK" ? -500 : 0) + Math.min(r.salesCount, 99);
  switch (params.sort) {
    case "price_asc":
      filtered.sort((a, b) => a.price - b.price);
      break;
    case "price_desc":
      filtered.sort((a, b) => b.price - a.price);
      break;
    case "availability":
      filtered.sort((a, b) => AVAIL_RANK[a.availability] - AVAIL_RANK[b.availability] || a.price - b.price);
      break;
    default:
      filtered.sort((a, b) => relevance(b) - relevance(a));
  }

  const total = filtered.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, params.page ?? 1), pages);
  const pageIds = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((r) => r.id);
  const items = await cardsByIds(pageIds, locale, params.engineId ?? null);

  return {
    items,
    total,
    page,
    pages,
    facets: {
      brands: [...brandCounts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name)),
      priceMin: prices.length ? Math.floor(Math.min(...prices)) : 0,
      priceMax: prices.length ? Math.ceil(Math.max(...prices)) : 0,
    },
  };
}

/** Load cards in the given order, with compatibility flag for the selected vehicle. */
export async function cardsByIds(ids: string[], locale: Locale, engineId: string | null): Promise<ProductCard[]> {
  if (!ids.length) return [];
  const rows = await db.product.findMany({
    where: { id: { in: ids } },
    select: {
      ...cardSelect,
      _count: { select: { compatibilities: { where: { verified: true } } } },
      compatibilities: engineId ? { where: { engineId, verified: true }, select: { id: true } } : false,
    },
  });
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids
    .map((id) => byId.get(id))
    .filter((r): r is NonNullable<typeof r> => !!r)
    .map((r) => {
      let compatible: boolean | null = null;
      if (engineId && r._count.compatibilities > 0) compatible = (r.compatibilities as { id: string }[] | undefined)?.length ? true : false;
      return toCard(r, locale, compatible);
    });
}

// ───────────────────────────── Home sections ─────────────────────────────

export async function homeSections(locale: Locale, engineId: string | null) {
  const now = new Date();
  const [best, recent, promos] = await Promise.all([
    db.product.findMany({ where: visibleWhere, orderBy: { salesCount: "desc" }, take: 8, select: { id: true } }),
    db.product.findMany({ where: visibleWhere, orderBy: { createdAt: "desc" }, take: 8, select: { id: true } }),
    db.product.findMany({
      where: {
        ...visibleWhere,
        promoPrice: { not: null },
        AND: [{ OR: [{ promoStartsAt: null }, { promoStartsAt: { lte: now } }] }, { OR: [{ promoEndsAt: null }, { promoEndsAt: { gte: now } }] }],
      },
      take: 8,
      select: { id: true },
    }),
  ]);
  const [bestSellers, recentlyAdded, specialOffers] = await Promise.all([
    cardsByIds(best.map((p) => p.id), locale, engineId),
    cardsByIds(recent.map((p) => p.id), locale, engineId),
    cardsByIds(promos.map((p) => p.id), locale, engineId),
  ]);
  return { bestSellers, recentlyAdded, specialOffers: specialOffers.filter((p) => p.onPromo) };
}

// ───────────────────────────── Product page ─────────────────────────────

export async function getProductPage(slug: string, locale: Locale, engineId: string | null) {
  const p = await db.product.findFirst({
    where: { slug, ...visibleWhere },
    select: {
      ...cardSelect,
      descriptionFr: true,
      descriptionAr: true,
      descriptionEn: true,
      specs: true,
      categoryId: true,
      partBrandId: true,
      category: { select: { slug: true, nameFr: true, nameAr: true, nameEn: true, icon: true, parent: { select: { slug: true, nameFr: true, nameAr: true, nameEn: true, icon: true } } } },
      images: { select: { url: true, alt: true }, orderBy: { sortOrder: "asc" } },
      references: { select: { type: true, value: true, brandLabel: true }, where: { type: { not: "EAN" } } },
      compatibilities: {
        where: { verified: true },
        select: { engine: { select: { id: true, name: true, powerHp: true, fuel: true, yearFrom: true, yearTo: true, model: { select: { name: true, brand: { select: { name: true } } } } } } },
        take: 200,
      },
    },
  });
  if (!p) return null;
  const card = toCard(p, locale, null);
  const fits = engineId ? p.compatibilities.some((c) => c.engine.id === engineId) : null;
  card.compatible = engineId && p.compatibilities.length ? fits : null;
  const similarRows = await db.product.findMany({
    where: { ...visibleWhere, id: { not: p.id }, categoryId: p.categoryId },
    orderBy: { salesCount: "desc" },
    take: 4,
    select: { id: true },
  });
  return {
    card,
    description: localized(p, "description", locale),
    specs: (Array.isArray(p.specs) ? p.specs : []) as { key: string; value: string }[],
    images: p.images,
    references: p.references,
    category: p.category,
    compatibilities: p.compatibilities.map((c) => c.engine),
    hasCompatibilityData: p.compatibilities.length > 0,
    similar: await cardsByIds(similarRows.map((r) => r.id), locale, engineId),
  };
}
