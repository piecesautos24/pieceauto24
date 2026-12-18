import type { SupplierConnector } from "./types";
import { parseCsvOffers } from "./csv";
import { parseXmlOffers } from "./xml";

/** Supplier-provided database export (CSV/XML file uploaded by an admin). No remote access at all. */
export const databaseImportConnector: SupplierConnector = {
  type: "DATABASE_IMPORT",
  capabilities: { remoteFetch: false, fileImport: true, liveAvailability: false },
  async testConnection() {
    return { ok: true, message: "File-based integration: upload the supplier export to synchronise." };
  },
  async fetchOffers(ctx) {
    if (!ctx.file) return { offers: [], errors: [{ message: "No file uploaded — use “Import a supplier file”." }], fullSnapshot: false };
    return ctx.file.name.toLowerCase().endsWith(".xml") ? parseXmlOffers(ctx.file.content, ctx.config) : parseCsvOffers(ctx.file.content, ctx.config);
  },
};

/** Other authorised integration (e.g. offers keyed by phone/e-mail with the supplier). Offers are maintained by hand. */
export const manualConnector: SupplierConnector = {
  type: "MANUAL",
  capabilities: { remoteFetch: false, fileImport: true, liveAvailability: false },
  async testConnection() {
    return { ok: true, message: "Manual integration: no automatic connection." };
  },
  async fetchOffers(ctx) {
    if (!ctx.file) return { offers: [], errors: [], fullSnapshot: false };
    return databaseImportConnector.fetchOffers(ctx);
  },
};
