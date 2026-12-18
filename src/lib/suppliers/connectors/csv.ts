import Papa from "papaparse";
import { ConnectorError, type ConnectorContext, type FetchResult, type SupplierConnector } from "./types";
import { mapRecord, mappingFrom, requireEndpoint, supplierFetch } from "./mapping";

export function parseCsvOffers(content: string, config: Record<string, unknown>): FetchResult {
  const parsed = Papa.parse<Record<string, string>>(content.replace(/^\uFEFF/, ""), {
    header: true,
    skipEmptyLines: true,
    delimiter: (config.delimiter as string) || "", // "" = auto-detect
    transformHeader: (h) => h.trim(),
  });
  const m = mappingFrom(config);
  const errors: FetchResult["errors"] = parsed.errors.slice(0, 50).map((e) => ({ message: `CSV row ${e.row}: ${e.message}` }));
  const offers = [];
  for (const row of parsed.data) {
    try {
      offers.push(mapRecord(row, m, config));
    } catch (e) {
      errors.push({ sku: row[m.sku], message: (e as Error).message });
    }
  }
  return { offers, errors, fullSnapshot: config.fullSnapshot !== false };
}

/** CSV feed published by the supplier at an (authenticated) URL, or uploaded export. */
export const csvConnector: SupplierConnector = {
  type: "CSV_FEED",
  capabilities: { remoteFetch: true, fileImport: true, liveAvailability: false },
  async testConnection(ctx: ConnectorContext) {
    const res = await supplierFetch(ctx, requireEndpoint(ctx));
    const text = await res.text();
    const r = parseCsvOffers(text.split("\n").slice(0, 21).join("\n"), ctx.config);
    if (!r.offers.length) return { ok: false, message: `Feed reachable but no valid rows with current mapping (${r.errors[0]?.message ?? "empty"})` };
    return { ok: true, message: `Feed reachable — ${r.offers.length}/20 sample rows valid` };
  },
  async fetchOffers(ctx) {
    if (ctx.file) return parseCsvOffers(ctx.file.content, ctx.config);
    const res = await supplierFetch(ctx, requireEndpoint(ctx));
    const text = await res.text();
    if (!text.trim()) throw new ConnectorError("empty feed");
    return parseCsvOffers(text, ctx.config);
  },
};
