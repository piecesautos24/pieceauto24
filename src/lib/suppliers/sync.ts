import "server-only";
import { Prisma, type SyncTrigger, type JobStatus } from "@prisma/client";
import { db } from "../db";
import { decryptJson } from "../crypto";
import { normalizeRef, slugify } from "../refs";
import { num } from "../money";
import { repriceProducts } from "../pricing/service";
import { getConnector, type ConnectorContext, type NormalizedOffer } from "./connectors";

// ───────────────────────────── Context ─────────────────────────────

export async function buildContext(supplierId: string, file?: ConnectorContext["file"]) {
  const supplier = await db.supplier.findUniqueOrThrow({ where: { id: supplierId }, include: { connector: true } });
  if (!supplier.connector) throw new Error("Supplier has no connector configured");
  let credentials: Record<string, string> = {};
  try {
    credentials = decryptJson(supplier.connector.credentialsEnc);
  } catch {
    throw new Error("Stored credentials cannot be decrypted (APP_ENCRYPTION_KEY changed?) — re-enter them");
  }
  const ctx: ConnectorContext = {
    supplier: { id: supplier.id, name: supplier.name, code: supplier.code, defaultDeliveryDays: supplier.defaultDeliveryDays },
    endpointUrl: supplier.connector.endpointUrl,
    credentials,
    config: (supplier.connector.config as Record<string, unknown>) ?? {},
    file,
  };
  const connector = getConnector(supplier.connector.type, supplier.connector.config);
  if (connector.capabilities.referenceLookup) {
    // Reference-lookup connectors refresh only what we already hold, oldest first.
    const known = await db.supplierOffer.findMany({ where: { supplierId }, orderBy: { stockUpdatedAt: "asc" }, take: 50, select: { supplierSku: true } });
    ctx.knownSkus = known.map((k) => k.supplierSku);
  }
  return { supplier, connector, ctx };
}

export async function testSupplierConnection(supplierId: string) {
  const { connector, ctx, supplier } = await buildContext(supplierId);
  let result: { ok: boolean; message: string };
  try {
    result = await connector.testConnection(ctx);
  } catch (e) {
    result = { ok: false, message: (e as Error).message };
  }
  await db.supplierConnector.update({
    where: { supplierId: supplier.id },
    data: { connectionStatus: result.ok ? "OK" : "ERROR", lastTestedAt: new Date(), lastTestMessage: result.message.slice(0, 500) },
  });
  return result;
}

// ───────────────────────────── Matching ─────────────────────────────

type MatchResult = { productId: string; method: "EAN" | "BRAND_MPN" | "OEM" } | null;

/**
 * Identify the PieceAuto24 product an offer refers to. Supplier names are ignored: they differ between
 * suppliers. Order: EAN → brand + manufacturer ref → OEM ref (only if unambiguous).
 */
export async function matchProduct(o: NormalizedOffer): Promise<MatchResult> {
  if (o.ean) {
    const ref = await db.productReference.findFirst({ where: { type: "EAN", normalized: normalizeRef(o.ean) }, select: { productId: true } });
    if (ref) return { productId: ref.productId, method: "EAN" };
  }
  if (o.manufacturerRef) {
    const refs = await db.productReference.findMany({
      where: { type: "MANUFACTURER", normalized: normalizeRef(o.manufacturerRef) },
      select: { productId: true, product: { select: { partBrand: { select: { name: true } } } } },
    });
    const brand = o.brand?.trim().toLowerCase();
    const sameBrand = brand ? refs.filter((r) => r.product.partBrand?.name.toLowerCase() === brand) : refs;
    if (sameBrand.length === 1) return { productId: sameBrand[0].productId, method: "BRAND_MPN" };
  }
  for (const oem of o.oemRefs) {
    const refs = await db.productReference.findMany({
      where: { type: "OEM", normalized: normalizeRef(oem) },
      select: { productId: true, product: { select: { partBrand: { select: { name: true } } } } },
    });
    // Several manufacturers make parts for the same OEM number → only match when it is unambiguous.
    const brand = o.brand?.trim().toLowerCase();
    const candidates = brand ? refs.filter((r) => r.product.partBrand?.name.toLowerCase() === brand) : refs;
    if (candidates.length === 1) return { productId: candidates[0].productId, method: "OEM" };
  }
  return null;
}

/** Unmatched offer → new PENDING_REVIEW product (never visible to customers until an admin activates it). */
async function createPendingProduct(o: NormalizedOffer): Promise<string> {
  const brand = o.brand
    ? await db.partBrand.upsert({ where: { name: o.brand }, create: { name: o.brand, slug: slugify(o.brand) || `brand-${Date.now()}` }, update: {} })
    : null;
  const category = o.categoryHint ? await db.category.findUnique({ where: { slug: o.categoryHint }, select: { id: true } }) : null;
  const baseSlug = slugify(`${o.name} ${o.brand ?? ""} ${o.manufacturerRef ?? o.supplierSku}`) || "piece";
  let slug = baseSlug;
  for (let i = 2; await db.product.findUnique({ where: { slug }, select: { id: true } }); i++) slug = `${baseSlug}-${i}`;
  const refs: Prisma.ProductReferenceCreateWithoutProductInput[] = [];
  if (o.manufacturerRef) refs.push({ type: "MANUFACTURER", value: o.manufacturerRef, normalized: normalizeRef(o.manufacturerRef) });
  if (o.ean) refs.push({ type: "EAN", value: o.ean, normalized: normalizeRef(o.ean) });
  for (const oem of o.oemRefs) refs.push({ type: "OEM", value: oem, normalized: normalizeRef(oem) });
  const unique = refs.filter((r, i) => refs.findIndex((x) => x.type === r.type && x.normalized === r.normalized) === i);
  const p = await db.product.create({
    data: {
      slug,
      nameFr: o.name.slice(0, 200),
      descriptionFr: o.description ?? null,
      partBrandId: brand?.id,
      categoryId: category?.id,
      status: "PENDING_REVIEW",
      images: o.imageUrl ? { create: [{ url: o.imageUrl }] } : undefined,
      references: { create: unique },
    },
  });
  return p.id;
}

// ───────────────────────────── Store offers ─────────────────────────────

type OfferCounters = Pick<SyncSummary, "imported" | "updated" | "newProducts" | "errors">;

/** Upsert normalised offers for a supplier (match → product, stock history). Returns the offer ids seen. */
async function applyOffers(supplierId: string, offers: NormalizedOffer[], summary: OfferCounters, touchedProducts: Set<string>, now: Date) {
  const seenIds: string[] = [];
  for (const o of offers) {
    try {
      if (o.currency && o.currency !== "TND") throw new Error(`currency ${o.currency} not supported (TND only)`);
      const existing = await db.supplierOffer.findUnique({ where: { supplierId_supplierSku: { supplierId, supplierSku: o.supplierSku } } });
      let productId = existing?.productId ?? null;
      let matchMethod = existing?.matchMethod ?? null;
      if (!productId) {
        const m = await matchProduct(o);
        if (m) {
          productId = m.productId;
          matchMethod = m.method;
        } else {
          productId = await createPendingProduct(o);
          matchMethod = "NEW";
          summary.newProducts++;
        }
      }
      const data = {
        productId,
        supplierProductName: o.name.slice(0, 300),
        brandName: o.brand ?? null,
        manufacturerRef: o.manufacturerRef ?? null,
        oemRefs: o.oemRefs,
        ean: o.ean ?? null,
        purchasePrice: new Prisma.Decimal(o.purchasePrice.toFixed(3)),
        currency: "TND",
        stockQty: o.stockQty,
        deliveryDays: o.deliveryDays ?? null,
        isAvailable: true,
        stockUpdatedAt: now,
        lastSeenAt: now,
        matchMethod,
      };
      let offerId: string;
      if (existing) {
        await db.supplierOffer.update({ where: { id: existing.id }, data });
        offerId = existing.id;
        summary.updated++;
      } else {
        offerId = (await db.supplierOffer.create({ data: { ...data, supplierId, supplierSku: o.supplierSku } })).id;
        summary.imported++;
      }
      if (!existing || existing.stockQty !== o.stockQty || num(existing.purchasePrice) !== o.purchasePrice) {
        await db.stockRecord.create({ data: { offerId, stockQty: o.stockQty, purchasePrice: data.purchasePrice } });
      }
      seenIds.push(offerId);
      if (productId) touchedProducts.add(productId);
      if (existing?.productId && existing.productId !== productId) touchedProducts.add(existing.productId);
    } catch (e) {
      summary.errors.push({ sku: o.supplierSku, message: (e as Error).message });
    }
  }
  return seenIds;
}

// ───────────────────────────── Run a sync ─────────────────────────────

const MAX_ERRORS_STORED = 100;

export type SyncSummary = {
  status: JobStatus;
  received: number;
  imported: number;
  updated: number;
  unavailable: number;
  newProducts: number;
  errors: { sku?: string; message: string }[];
  message?: string;
};

export async function runSupplierSync(
  supplierId: string,
  opts: { trigger: SyncTrigger; jobId?: string; file?: ConnectorContext["file"] },
): Promise<SyncSummary> {
  const startedAt = new Date();
  const log = await db.syncLog.create({ data: { supplierId, jobId: opts.jobId, trigger: opts.trigger, status: "RUNNING", startedAt } });
  const summary: SyncSummary = { status: "SUCCEEDED", received: 0, imported: 0, updated: 0, unavailable: 0, newProducts: 0, errors: [] };
  const touchedProducts = new Set<string>();
  try {
    const { connector, ctx, supplier } = await buildContext(supplierId, opts.file);
    if (supplier.status === "DISABLED") throw new Error("Supplier is disabled");
    const result = await connector.fetchOffers(ctx);
    summary.received = result.offers.length;
    summary.errors.push(...result.errors);
    const now = new Date();
    const seenIds = await applyOffers(supplierId, result.offers, summary, touchedProducts, now);

    if (result.fullSnapshot) {
      // Offers absent from a complete catalogue are no longer available at this supplier.
      const gone = await db.supplierOffer.findMany({
        where: { supplierId, isAvailable: true, id: { notIn: seenIds } },
        select: { id: true, productId: true },
      });
      if (gone.length) {
        await db.supplierOffer.updateMany({ where: { id: { in: gone.map((g) => g.id) } }, data: { isAvailable: false, stockQty: 0, stockUpdatedAt: now } });
        gone.forEach((g) => g.productId && touchedProducts.add(g.productId));
      }
      summary.unavailable = gone.length;
    }

    await repriceProducts([...touchedProducts]);
    if (summary.errors.length) summary.status = summary.received > summary.errors.length ? "PARTIAL" : "FAILED";
    if (summary.received === 0 && summary.errors.length === 0) summary.message = "No offers returned";
    await db.supplier.update({ where: { id: supplierId }, data: { lastSyncAt: new Date() } });
    await db.supplierConnector.update({
      where: { supplierId },
      data: { connectionStatus: summary.status === "FAILED" ? "ERROR" : "OK", lastTestedAt: new Date() },
    });
  } catch (e) {
    summary.status = "FAILED";
    summary.message = (e as Error).message.slice(0, 500);
    await db.supplierConnector
      .update({ where: { supplierId }, data: { connectionStatus: "ERROR", lastTestMessage: summary.message, lastTestedAt: new Date() } })
      .catch(() => undefined);
  }
  await db.syncLog.update({
    where: { id: log.id },
    data: {
      status: summary.status,
      finishedAt: new Date(),
      received: summary.received,
      imported: summary.imported,
      updated: summary.updated,
      unavailable: summary.unavailable,
      newProducts: summary.newProducts,
      errorCount: summary.errors.length,
      errors: summary.errors.slice(0, MAX_ERRORS_STORED),
      message: summary.message,
    },
  });
  return summary;
}

// ───────────────────────────── One reference on demand ─────────────────────────────

/**
 * Search one reference at a supplier whose connector supports it (e.g. STF B2B) and store the offers found.
 * Logged like a manual sync; nothing is marked unavailable (partial result).
 */
export async function lookupSupplierReference(supplierId: string, reference: string): Promise<SyncSummary> {
  const startedAt = new Date();
  const log = await db.syncLog.create({ data: { supplierId, trigger: "MANUAL", status: "RUNNING", startedAt, message: `lookup ${reference.slice(0, 60)}` } });
  const summary: SyncSummary = { status: "SUCCEEDED", received: 0, imported: 0, updated: 0, unavailable: 0, newProducts: 0, errors: [] };
  const touchedProducts = new Set<string>();
  try {
    const { connector, ctx, supplier } = await buildContext(supplierId);
    if (supplier.status === "DISABLED") throw new Error("Supplier is disabled");
    if (!connector.searchReference) throw new Error("This connector cannot search a single reference");
    const result = await connector.searchReference(ctx, reference);
    summary.received = result.offers.length;
    summary.errors.push(...result.errors);
    await applyOffers(supplierId, result.offers, summary, touchedProducts, new Date());
    await repriceProducts([...touchedProducts]);
    if (summary.errors.length) summary.status = summary.received > summary.errors.length ? "PARTIAL" : "FAILED";
    summary.message = summary.received === 0 && summary.errors.length === 0 ? `No offer for ${reference}` : `${summary.received} offer(s) for ${reference}`;
    await db.supplierConnector.update({ where: { supplierId }, data: { connectionStatus: "OK", lastTestedAt: new Date() } });
  } catch (e) {
    summary.status = "FAILED";
    summary.message = (e as Error).message.slice(0, 500);
    await db.supplierConnector
      .update({ where: { supplierId }, data: { connectionStatus: "ERROR", lastTestMessage: summary.message, lastTestedAt: new Date() } })
      .catch(() => undefined);
  }
  await db.syncLog.update({
    where: { id: log.id },
    data: {
      status: summary.status,
      finishedAt: new Date(),
      received: summary.received,
      imported: summary.imported,
      updated: summary.updated,
      newProducts: summary.newProducts,
      errorCount: summary.errors.length,
      errors: summary.errors.slice(0, MAX_ERRORS_STORED),
      message: summary.message,
    },
  });
  return summary;
}

// ───────────────────────────── Queue ─────────────────────────────

export async function enqueueSync(supplierId: string, trigger: SyncTrigger) {
  const pending = await db.syncJob.findFirst({ where: { supplierId, status: { in: ["QUEUED", "RUNNING"] } } });
  if (pending) return pending;
  return db.syncJob.create({ data: { supplierId, trigger } });
}

/** Atomically claim the next queued job (safe with several workers). */
async function claimNextJob() {
  const rows = await db.$queryRaw<{ id: string }[]>`
    UPDATE "SyncJob" SET status = 'RUNNING', "lockedAt" = now(), attempts = attempts + 1
    WHERE id = (
      SELECT id FROM "SyncJob" WHERE status = 'QUEUED' AND "runAfter" <= now()
      ORDER BY "runAfter" ASC FOR UPDATE SKIP LOCKED LIMIT 1
    ) RETURNING id`;
  return rows[0]?.id ? db.syncJob.findUnique({ where: { id: rows[0].id } }) : null;
}

export async function processJob(jobId: string) {
  const job = await db.syncJob.findUniqueOrThrow({ where: { id: jobId } });
  const s = await runSupplierSync(job.supplierId, { trigger: job.trigger, jobId: job.id });
  await db.syncJob.update({ where: { id: job.id }, data: { status: s.status, lockedAt: null } });
  return s;
}

/** Process queued jobs until the queue is empty (or `max` reached). */
export async function drainQueue(max = 20) {
  let n = 0;
  for (; n < max; n++) {
    const job = await claimNextJob();
    if (!job) break;
    await processJob(job.id);
  }
  return n;
}

/** Enqueue a SCHEDULED job for each active supplier whose sync interval has elapsed. */
export async function scheduleDueSyncs(now = new Date()) {
  const suppliers = await db.supplier.findMany({
    where: { status: "ACTIVE", connector: { type: { in: ["DEMO", "REST_API", "CSV_FEED", "XML_FEED"] } } },
    select: { id: true, lastSyncAt: true, syncFrequencyMinutes: true },
  });
  let queued = 0;
  for (const s of suppliers) {
    if (s.syncFrequencyMinutes <= 0) continue;
    const due = !s.lastSyncAt || now.getTime() - s.lastSyncAt.getTime() >= s.syncFrequencyMinutes * 60_000;
    if (due) {
      await enqueueSync(s.id, "SCHEDULED");
      queued++;
    }
  }
  return queued;
}

/** Recover jobs left RUNNING by a crashed worker. */
export async function releaseStuckJobs(olderThanMinutes = 30) {
  return db.syncJob.updateMany({
    where: { status: "RUNNING", lockedAt: { lt: new Date(Date.now() - olderThanMinutes * 60_000) } },
    data: { status: "QUEUED", lockedAt: null },
  });
}

// ───────────────────────────── Order-time verification ─────────────────────────────

/**
 * Ask the supplier for live stock on specific offers (if the connector supports it) and update them.
 * Returns null when the connector cannot verify live → the admin must confirm with the supplier manually.
 */
export async function liveCheckOffers(offerIds: string[]) {
  const offers = await db.supplierOffer.findMany({ where: { id: { in: offerIds } }, include: { supplier: { include: { connector: true } } } });
  const results: Record<string, { stockQty: number; purchasePrice?: number } | null> = {};
  const bySupplier = new Map<string, typeof offers>();
  offers.forEach((o) => bySupplier.set(o.supplierId, [...(bySupplier.get(o.supplierId) ?? []), o]));
  for (const [supplierId, list] of bySupplier) {
    const { connector, ctx } = await buildContext(supplierId);
    if (!connector.checkAvailability) {
      list.forEach((o) => (results[o.id] = null));
      continue;
    }
    try {
      const live = await connector.checkAvailability(ctx, list.map((o) => o.supplierSku));
      for (const o of list) {
        const r = live[o.supplierSku];
        results[o.id] = r ?? { stockQty: 0 };
        await db.supplierOffer.update({
          where: { id: o.id },
          data: {
            stockQty: r?.stockQty ?? 0,
            ...(r?.purchasePrice ? { purchasePrice: new Prisma.Decimal(r.purchasePrice.toFixed(3)) } : {}),
            stockUpdatedAt: new Date(),
          },
        });
      }
    } catch {
      list.forEach((o) => (results[o.id] = null));
    }
  }
  return results;
}
