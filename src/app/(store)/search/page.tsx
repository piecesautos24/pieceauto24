import type { Metadata } from "next";
import { getI18n } from "@/lib/i18n/server";
import { fmt } from "@/lib/i18n/config";
import { getSelectedVehicle, searchProducts } from "@/lib/catalog/queries";
import { parseSearchParams, type RawParams } from "@/lib/catalog/params";
import { Container } from "@/components/ui/misc";
import { ResultsView } from "@/components/catalog/results-view";
import { refreshLiveStock } from "@/lib/suppliers/live-stock";
import { db } from "@/lib/db";
import { normalizeRef } from "@/lib/refs";

type Props = { searchParams: Promise<RawParams> };

// Room for the supplier check (page waits up to 12 s for a reference without a price).
export const maxDuration = 30;

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { d } = await getI18n();
  const q = (await searchParams).q;
  return { title: q ? fmt(d.catalog.resultsFor, { q: String(q) }) : d.common.search, robots: { index: false } };
}

export default async function SearchPage({ searchParams }: Props) {
  const raw = await searchParams;
  const { d, locale } = await getI18n();
  const vehicle = await getSelectedVehicle();
  const params = { ...parseSearchParams(raw), engineId: vehicle?.engineId ?? null };
  let result = await searchProducts(params, locale);
  // A customer typed a reference: ask the supplier live for the first results, then show fresh stock.
  // Active products with exactly this reference but no price yet (made by hand) are hidden from the
  // shop until priced: ask the supplier for them too, so they appear with their price.
  if (params.q) {
    const norm = normalizeRef(params.q);
    const unpriced = norm.length >= 3
      ? await db.product.findMany({
          where: { status: "ACTIVE", isDemo: false, sellingPrice: null, priceOverride: null, references: { some: { type: "MANUFACTURER", normalized: norm } } },
          select: { id: true },
          take: 3,
        })
      : [];
    const ids = [...unpriced.map((p) => p.id), ...result.items.map((i) => i.id)].slice(0, 3);
    // A reference without a price shows nothing until STF answers: wait longer (12 s) for it.
    const deadline = Date.now() + 12_000;
    let refreshed = ids.length ? await refreshLiveStock(ids, { waitMs: unpriced.length ? 12_000 : undefined }) : false;
    // Another request (e.g. a second request of the same search) may already be asking STF for this reference:
    // wait for its price instead of answering "nothing found".
    if (!refreshed && unpriced.length) refreshed = await waitForPrice(unpriced.map((p) => p.id), params.q, deadline);
    if (refreshed) result = await searchProducts(params, locale);
  }
  return (
    <Container className="py-8">
      <h1 className="mb-6 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
        {params.q ? fmt(d.catalog.resultsFor, { q: params.q }) : d.common.search}
      </h1>
      <ResultsView d={d} result={result} params={params} raw={raw} basePath="/search" vehicle={vehicle} hidden={params.category ? { cat: params.category } : {}} />
    </Container>
  );
}

/** While an STF search for this reference is still running, wait (until the deadline) for one of the products to get a price. */
async function waitForPrice(productIds: string[], reference: string, deadline: number): Promise<boolean> {
  const start = Date.now();
  const startedSince = new Date(start - 60_000);
  while (Date.now() < deadline) {
    const priced = await db.product.count({ where: { id: { in: productIds }, OR: [{ sellingPrice: { not: null } }, { priceOverride: { not: null } }] } });
    if (priced) return true;
    const running = await db.syncLog.count({ where: { status: "RUNNING", startedAt: { gte: startedSince }, message: { contains: reference.trim(), mode: "insensitive" } } });
    // Give the other request ~2 s to start its STF search before giving up.
    if (!running && Date.now() - start > 2_000) return false;
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}
