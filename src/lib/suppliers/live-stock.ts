import "server-only";
import { headers } from "next/headers";
import { after } from "next/server";
import { db } from "../db";
import { repriceProducts } from "../pricing/service";
import { getConnector } from "./connectors";
import { liveCheckOffers } from "./sync";
import { LIVE_FRESH_MS, LIVE_TIME_BUDGET_MS, VisitorLimiter, pickStaleOffers } from "./live-stock-rules";

const limiter = new VisitorLimiter();
const inFlight = new Set<string>();

async function visitorKey() {
  try {
    const h = await headers();
    return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
  } catch {
    return "unknown";
  }
}

/**
 * When a customer looks at products (search results or a product page), ask the supplier again for
 * the stock and price of their offers, for suppliers that can search one reference live (STF).
 * Only offers not checked in the last 30 minutes, at most 3 per view, at most 20 per visitor per
 * 10 minutes, and the page waits at most 6 seconds (the check then finishes in the background and the
 * next visitor sees it). Never throws: on any problem the page shows what the site already had.
 * Returns true when something was updated in time for this page.
 */
export async function refreshLiveStock(productIds: string[]): Promise<boolean> {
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
    if (!picked.length) return false;
    const allowed = limiter.take(await visitorKey(), picked.length);
    picked = picked.slice(0, allowed);
    if (!picked.length) return false;

    const ids = picked.map((o) => o.id);
    ids.forEach((id) => inFlight.add(id));
    const work = (async () => {
      try {
        await liveCheckOffers(ids);
        const productIdsTouched = [...new Set(picked.map((o) => o.productId).filter((id): id is string => !!id))];
        await repriceProducts(productIdsTouched);
        return true;
      } finally {
        ids.forEach((id) => inFlight.delete(id));
      }
    })();
    // If the page stops waiting, keep the server alive until the check is finished and stored.
    try {
      after(() => work.catch(() => false));
    } catch {
      /* outside a request: nothing to keep alive */
    }
    const timeout = new Promise<false>((resolve) => setTimeout(() => resolve(false), LIVE_TIME_BUDGET_MS));
    return await Promise.race([work.catch(() => false), timeout]);
  } catch {
    return false;
  }
}
