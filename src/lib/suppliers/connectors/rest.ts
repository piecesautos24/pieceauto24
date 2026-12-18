// Generic connector for an OFFICIAL supplier JSON API. Every supplier API differs: configure paths,
// pagination and field mapping in the supplier's connector config. Nothing works until real
// credentials are entered and "Test connection" succeeds against the supplier's actual API.
import { ConnectorError, type AvailabilityCheck, type ConnectorContext, type FetchResult, type SupplierConnector } from "./types";
import { getPath, mapRecord, mappingFrom, parseNumber, requireEndpoint, supplierFetch } from "./mapping";

type RestConfig = {
  catalogPath?: string; // e.g. "/v1/products"
  itemsPath?: string; // where the array lives in the JSON response, e.g. "data.items"
  pageParam?: string; // e.g. "page" — enables pagination
  pageSizeParam?: string;
  pageSize?: number;
  maxPages?: number;
  healthPath?: string; // lightweight endpoint for "Test connection"
  availabilityPath?: string; // e.g. "/v1/stock?skus={skus}" — enables live verification
  availabilityItemsPath?: string;
};

function url(ctx: ConnectorContext, path: string | undefined) {
  const base = requireEndpoint(ctx);
  return path ? new URL(path, base.endsWith("/") ? base : base + "/").toString() : base;
}

export const restConnector: SupplierConnector = {
  type: "REST_API",
  capabilities: { remoteFetch: true, fileImport: false, liveAvailability: true },
  async testConnection(ctx) {
    const cfg = ctx.config as RestConfig;
    const res = await supplierFetch(ctx, url(ctx, cfg.healthPath ?? cfg.catalogPath));
    const ct = res.headers.get("content-type") ?? "";
    if (!ct.includes("json")) return { ok: false, message: `Unexpected content-type "${ct}" — is this the API endpoint?` };
    await res.json();
    return { ok: true, message: "API reachable and authenticated" };
  },
  async fetchOffers(ctx) {
    const cfg = ctx.config as RestConfig;
    const m = mappingFrom(ctx.config);
    const offers: FetchResult["offers"] = [];
    const errors: FetchResult["errors"] = [];
    const maxPages = cfg.pageParam ? Math.min(cfg.maxPages ?? 50, 500) : 1;
    let complete = true;
    for (let page = 1; page <= maxPages; page++) {
      const u = new URL(url(ctx, cfg.catalogPath));
      if (cfg.pageParam) u.searchParams.set(cfg.pageParam, String(page));
      if (cfg.pageSizeParam && cfg.pageSize) u.searchParams.set(cfg.pageSizeParam, String(cfg.pageSize));
      const json = await (await supplierFetch(ctx, u.toString())).json();
      const items = cfg.itemsPath ? getPath(json, cfg.itemsPath) : json;
      if (!Array.isArray(items)) throw new ConnectorError(`no array at itemsPath "${cfg.itemsPath ?? "(root)"}"`);
      for (const it of items) {
        try {
          offers.push(mapRecord(it, m, ctx.config));
        } catch (e) {
          errors.push({ message: (e as Error).message });
        }
      }
      if (!cfg.pageParam || items.length === 0 || (cfg.pageSize && items.length < cfg.pageSize)) break;
      if (page === maxPages) complete = false; // stopped early: don't mark missing offers as unavailable
    }
    return { offers, errors, fullSnapshot: complete && ctx.config.fullSnapshot !== false };
  },
  async checkAvailability(ctx, skus) {
    const cfg = ctx.config as RestConfig;
    if (!cfg.availabilityPath) throw new ConnectorError("availabilityPath not configured");
    const m = mappingFrom(ctx.config);
    const json = await (await supplierFetch(ctx, url(ctx, cfg.availabilityPath.replace("{skus}", encodeURIComponent(skus.join(",")))))).json();
    const items = cfg.availabilityItemsPath ? getPath(json, cfg.availabilityItemsPath) : json;
    const out: AvailabilityCheck = {};
    if (Array.isArray(items)) {
      for (const it of items) {
        const sku = String(getPath(it, m.sku) ?? "");
        if (sku) out[sku] = { stockQty: Math.max(0, Math.floor(parseNumber(getPath(it, m.stock)) || 0)), purchasePrice: parseNumber(getPath(it, m.price)) || undefined };
      }
    }
    return out;
  },
};
