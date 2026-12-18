import { XMLParser } from "fast-xml-parser";
import { ConnectorError, type ConnectorContext, type FetchResult, type SupplierConnector } from "./types";
import { getPath, mapRecord, mappingFrom, requireEndpoint, supplierFetch } from "./mapping";

export function parseXmlOffers(content: string, config: Record<string, unknown>): FetchResult {
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_", parseTagValue: false, processEntities: true });
  let doc: unknown;
  try {
    doc = parser.parse(content);
  } catch (e) {
    throw new ConnectorError(`invalid XML: ${(e as Error).message}`);
  }
  const itemPath = (config.itemPath as string) || "catalog.item";
  let items = getPath(doc, itemPath);
  if (items === undefined) throw new ConnectorError(`no items at path "${itemPath}"`);
  if (!Array.isArray(items)) items = [items];
  const m = mappingFrom(config);
  const offers = [];
  const errors: FetchResult["errors"] = [];
  for (const it of items as unknown[]) {
    try {
      offers.push(mapRecord(it, m, config));
    } catch (e) {
      errors.push({ message: (e as Error).message });
    }
  }
  return { offers, errors, fullSnapshot: config.fullSnapshot !== false };
}

export const xmlConnector: SupplierConnector = {
  type: "XML_FEED",
  capabilities: { remoteFetch: true, fileImport: true, liveAvailability: false },
  async testConnection(ctx: ConnectorContext) {
    const res = await supplierFetch(ctx, requireEndpoint(ctx));
    const r = parseXmlOffers(await res.text(), ctx.config);
    return r.offers.length
      ? { ok: true, message: `Feed reachable — ${r.offers.length} valid items, ${r.errors.length} errors` }
      : { ok: false, message: `Feed reachable but no valid items (${r.errors[0]?.message ?? "empty"})` };
  },
  async fetchOffers(ctx) {
    if (ctx.file) return parseXmlOffers(ctx.file.content, ctx.config);
    const res = await supplierFetch(ctx, requireEndpoint(ctx));
    return parseXmlOffers(await res.text(), ctx.config);
  },
};
