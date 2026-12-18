// DEMO connector — generates fictional offers from src/lib/demo/catalog.ts. It never makes a network
// request and must never be used for a real supplier.
import { DEMO_PRODUCTS, DEMO_PROFILES, seeded } from "../../demo/catalog";
import type { NormalizedOffer, SupplierConnector } from "./types";

export const demoConnector: SupplierConnector = {
  type: "DEMO",
  capabilities: { remoteFetch: true, fileImport: false, liveAvailability: true },
  async testConnection(ctx) {
    const profile = DEMO_PROFILES[String(ctx.config.demoProfile ?? "")];
    return profile
      ? { ok: true, message: `Demo connector (profile "${profile.code}") — fictional data, no network access.` }
      : { ok: false, message: `Unknown demo profile "${String(ctx.config.demoProfile)}"` };
  },
  async fetchOffers(ctx) {
    const profile = DEMO_PROFILES[String(ctx.config.demoProfile ?? "alpha")] ?? DEMO_PROFILES.alpha;
    // Stock changes every hour so repeated syncs show updates.
    const hourSeed = String(Math.floor(Date.now() / 3600_000));
    const offers: NormalizedOffer[] = [];
    for (const p of DEMO_PRODUCTS) {
      if (seeded(`${profile.code}:cov:${p.key}`) > profile.coverage) continue;
      const priceJitter = 0.92 + seeded(`${profile.code}:price:${p.key}`) * 0.16;
      const stockRoll = seeded(`${profile.code}:stock:${p.key}:${hourSeed}`);
      const stockQty = stockRoll < 0.12 ? 0 : Math.round(stockRoll * profile.stockLevel * 2);
      offers.push({
        supplierSku: `${profile.code.toUpperCase()}-${p.key.toUpperCase()}`,
        name: `${profile.namePrefix}${p.name.fr.toUpperCase()} ${p.brand.toUpperCase()}`.trim(),
        brand: p.brand,
        manufacturerRef: p.mpn,
        oemRefs: p.oem,
        ean: p.ean ?? null,
        purchasePrice: Math.round(p.cost * profile.priceFactor * priceJitter * 1000) / 1000,
        currency: "TND",
        stockQty,
        deliveryDays: profile.deliveryDays + (seeded(`${profile.code}:dd:${p.key}`) > 0.8 ? 2 : 0),
        categoryHint: p.cat,
      });
    }
    if (profile.unmatched) {
      // Items with no match in the catalogue → become PENDING_REVIEW products for an admin to validate.
      offers.push(
        { supplierSku: "GAMMA-NEW-001", name: "KIT RENFORT SILENTBLOC TRAIN ARRIERE", brand: "Febi Bilstein", manufacturerRef: "FB-99001", oemRefs: ["DEMO-OEM-99001"], purchasePrice: 64, stockQty: 6, deliveryDays: 2, categoryHint: "bras-suspension" },
        { supplierSku: "GAMMA-NEW-002", name: "CAPTEUR PMH VILEBREQUIN", brand: "Bosch", manufacturerRef: "BO-99002", oemRefs: ["DEMO-OEM-99002"], purchasePrice: 77.5, stockQty: 3, deliveryDays: 1, categoryHint: "capteurs" },
      );
    }
    return { offers, errors: [], fullSnapshot: true };
  },
  async checkAvailability(ctx, skus) {
    const { offers } = await demoConnector.fetchOffers(ctx);
    return Object.fromEntries(offers.filter((o) => skus.includes(o.supplierSku)).map((o) => [o.supplierSku, { stockQty: o.stockQty, purchasePrice: o.purchasePrice }]));
  },
};
