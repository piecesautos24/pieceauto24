import "server-only";
import { headers } from "next/headers";
import { after } from "next/server";
import { db } from "../db";
import { repriceProducts } from "../pricing/service";
import { getConnector } from "./connectors";
import { liveCheckOffers, lookupSupplierReference } from "./sync";
import { LIVE_FRESH_MS, LIVE_MAX_PER_VIEW, LIVE_TIME_BUDGET_MS, VisitorLimiter, pickStaleOffers } from "./live-stock-rules";

const limiter = new VisitorLimiter();
const inFlight = new Set<string>();
/** Lookups tried on this server instance (also covers lookups that failed, whose log may not name the reference). */
const triedAt = new Map<string, number>();

async function visitorKey() {
  try {
    const h = await headers();
    return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
  } catch {
    return "unknown";
  }
}

/** Active suppliers whose connector can search one reference live (STF). */
async function lookupSuppliers() {
  const suppliers = await db.supplier.findMany({
    where: { status: "ACTIVE", connector: { isNot: null } },
    select: { id: true, connector: { select: { type: true, config: true } } },
  });
  return suppliers.filter((s) => s.connector && getConnector(s.connector.type, s.connector.config).capabilities.referenceLookup).map((s) => s.id);
}

/**
 * Products that have a manufacturer reference but no offer yet from a live supplier (e.g. a product the
 * admin created by hand): search that reference at the supplier. A reference searched in the last
 * 30 minutes (by anyone, see the sync history) is not searched again.
 */
async function missingLookups(productIds: string[], max: number) {
  if (max <= 0) return [];
  const suppliers = await lookupSuppliers();
  if (!suppliers.length) return [];
  const products = await db.product.findMany({
    where: { id: { in: productIds }, isDemo: false }, // demo products are fictitious: never ask the supplier
    select: { id: true, references: { where: { type: "MANUFACTURER" }, select: { value: true }, take: 1 }, offers: { select: { supplierId: true } } },
  });
  const since = new Date(Date.now() - LIVE_FRESH_MS);
  const out: { supplierId: string; reference: string }[] = [];
  for (const id of productIds) {
    const p = products.find((x) => x.id === id);
    const reference = p?.references[0]?.value?.trim();
    if (!p || !reference) continue;
    for (const supplierId of suppliers) {
      if (out.length >= max) return out;
      if (p.offers.some((o) => o.supplierId === supplierId)) continue;
      const key = `${supplierId}:${reference.toUpperCase()}`;
      if (inFlight.has(key) || Date.now() - (triedAt.get(key) ?? 0) < LIVE_FRESH_MS) continue;
      const recent = await db.syncLog.findFirst({
        where: { supplierId, startedAt: { gte: since }, message: { contains: reference, mode: "insensitive" } },
        select: { id: true },
      });
      if (!recent) out.push({ supplierId, reference });
    }
  }
  return out;
}

/**
 * When products are looked at (shop search, product page, admin product search), ask the live supplier (STF):
 *  - again for the stock and price of their offers not checked in the last 30 minutes;
 *  - for products without an offer there yet, search their manufacturer reference (fills price and stock).
 * At most 3 supplier requests per view, 20 per visitor per 10 minutes; the page waits at most 6 seconds
 * (or opts.waitMs)
 * and the check then finishes in the background. Never throws. Returns true when something was updated
 * in time for this page.
 */
export async function refreshLiveStock(productIds: string[], opts: { waitMs?: number } = {}): Promise<boolean> {
  if (!productIds.length) return false;
  try {
    const offers = await db.supplierOffer.findMany({
      where: {
        productId: { in: productIds },
        supplier: { status: "ACTIVE", connector: { isNot: null } },
        stockUpdatedAt: { lt: new Date(Date.now() - LIVE_FRESH_MS) },
      },
      select: { id: true, productId: true, stockUpdatedAt: true, supplier: { select: { connector: { select: { type: true, config: true } } } } },
    });
    const live = offers.filter((o) => {
      const c = o.supplier.connector;
      return c && getConnector(c.type, c.config).capabilities.referenceLookup && !inFlight.has(o.id);
    });
    let picked = pickStaleOffers(live);
    let lookups = await missingLookups(productIds, LIVE_MAX_PER_VIEW - picked.length);
    const wanted = picked.length + lookups.length;
    if (!wanted) return false;
    let allowed = limiter.take(await visitorKey(), wanted);
    if (!allowed) return false;
    picked = picked.slice(0, allowed);
    allowed -= picked.length;
    lookups = lookups.slice(0, allowed);

    const offerIds = picked.map((o) => o.id);
    const lookupKeys = lookups.map((l) => `${l.supplierId}:${l.reference.toUpperCase()}`);
    offerIds.forEach((id) => inFlight.add(id));
    lookupKeys.forEach((k) => {
      inFlight.add(k);
      triedAt.set(k, Date.now());
    });
    if (triedAt.size > 5000) triedAt.clear();

    const work = (async () => {
      try {
        if (offerIds.length) {
          await liveCheckOffers(offerIds);
          await repriceProducts([...new Set(picked.map((o) => o.productId).filter((id): id is string => !!id))]);
        }
        // lookupSupplierReference matches the product by its manufacturer reference, stores the offer and reprices.
        for (const l of lookups) await lookupSupplierReference(l.supplierId, l.reference);
        return true;
      } finally {
        offerIds.forEach((id) => inFlight.delete(id));
        lookupKeys.forEach((k) => inFlight.delete(k));
      }
    })();
    // If the page stops waiting, keep the server alive until the check is finished and stored.
    try {
      after(() => work.catch(() => false));
    } catch {
      /* outside a request: nothing to keep alive */
    }
    const timeout = new Promise<false>((resolve) => setTimeout(() => resolve(false), opts.waitMs ?? LIVE_TIME_BUDGET_MS));
    return await Promise.race([work.catch(() => false), timeout]);
  } catch {
    return false;
  }
}
