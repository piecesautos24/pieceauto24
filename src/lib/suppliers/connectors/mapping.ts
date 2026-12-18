// Shared helpers: configurable field mapping (supplier column → normalised field) and authenticated fetch.
import { ConnectorError, type ConnectorContext, type NormalizedOffer } from "./types";

export type FieldMapping = {
  sku: string;
  name: string;
  price: string;
  stock: string;
  brand?: string;
  manufacturerRef?: string;
  oem?: string; // may contain several refs separated by oemSeparator
  ean?: string;
  deliveryDays?: string;
  category?: string;
  image?: string;
  description?: string;
  currency?: string;
};

export const DEFAULT_MAPPING: FieldMapping = {
  sku: "sku",
  name: "name",
  price: "price",
  stock: "stock",
  brand: "brand",
  manufacturerRef: "mpn",
  oem: "oem",
  ean: "ean",
  deliveryDays: "delivery_days",
  category: "category",
  image: "image",
  description: "description",
};

export function getPath(obj: unknown, path: string | undefined): unknown {
  if (!path) return undefined;
  return path.split(".").reduce<unknown>((acc, k) => (acc && typeof acc === "object" ? (acc as Record<string, unknown>)[k] : undefined), obj);
}

function str(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "object" && v !== null && "#text" in v) return String((v as Record<string, unknown>)["#text"]).trim() || null;
  const s = String(v).trim();
  return s === "" ? null : s;
}

/** "1 234,50" / "1,234.50" / "45.000" → number */
export function parseNumber(v: unknown): number {
  if (typeof v === "number") return v;
  let s = (str(v) ?? "").replace(/\s|DT|TND/gi, "");
  if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else if (s.includes(",")) s = s.replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

export function mappingFrom(config: Record<string, unknown>): FieldMapping {
  return { ...DEFAULT_MAPPING, ...((config.mapping as Partial<FieldMapping>) ?? {}) };
}

/** Convert a raw supplier record into a NormalizedOffer, or throw a readable error. */
export function mapRecord(raw: unknown, m: FieldMapping, config: Record<string, unknown>): NormalizedOffer {
  const sku = str(getPath(raw, m.sku));
  if (!sku) throw new ConnectorError(`missing "${m.sku}"`);
  const name = str(getPath(raw, m.name));
  if (!name) throw new ConnectorError(`${sku}: missing "${m.name}"`);
  const price = parseNumber(getPath(raw, m.price));
  if (!(price > 0)) throw new ConnectorError(`${sku}: invalid price`);
  const stockRaw = getPath(raw, m.stock);
  const stock = typeof stockRaw === "boolean" ? (stockRaw ? 1 : 0) : Math.max(0, Math.floor(parseNumber(stockRaw) || 0));
  const sep = typeof config.oemSeparator === "string" ? config.oemSeparator : /[;,|]/;
  const oemRaw = getPath(raw, m.oem);
  const oemRefs = (Array.isArray(oemRaw) ? oemRaw.map(str) : (str(oemRaw) ?? "").split(sep)).map((s) => (s ?? "").trim()).filter(Boolean) as string[];
  const dd = parseNumber(getPath(raw, m.deliveryDays));
  return {
    supplierSku: sku,
    name,
    brand: str(getPath(raw, m.brand)),
    manufacturerRef: str(getPath(raw, m.manufacturerRef)),
    oemRefs,
    ean: str(getPath(raw, m.ean)),
    purchasePrice: price,
    currency: str(getPath(raw, m.currency)) ?? (typeof config.currency === "string" ? config.currency : "TND"),
    stockQty: stock,
    deliveryDays: Number.isFinite(dd) ? Math.round(dd) : null,
    categoryHint: str(getPath(raw, m.category)),
    imageUrl: str(getPath(raw, m.image)),
    description: str(getPath(raw, m.description)),
  };
}

/** Authenticated request using the scheme configured for the supplier. Credentials never leave the server. */
export async function supplierFetch(ctx: ConnectorContext, url: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const auth = (ctx.config.auth as string) ?? "none";
  const c = ctx.credentials;
  const target = new URL(url);
  if (auth === "bearer" && c.token) headers.set("Authorization", `Bearer ${c.token}`);
  else if (auth === "basic" && c.username) headers.set("Authorization", `Basic ${Buffer.from(`${c.username}:${c.password ?? ""}`).toString("base64")}`);
  else if (auth === "header" && c.apiKey) headers.set((ctx.config.authHeader as string) || "X-Api-Key", c.apiKey);
  else if (auth === "query" && c.apiKey) target.searchParams.set((ctx.config.authQueryParam as string) || "api_key", c.apiKey);
  headers.set("User-Agent", "PieceAuto24-SupplierSync/1.0");
  const timeoutMs = Number(ctx.config.timeoutMs ?? 30000);
  let res: Response;
  try {
    res = await fetch(target, { ...init, headers, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
  } catch (e) {
    throw new ConnectorError(`network error: ${(e as Error).message}`);
  }
  if (res.status === 401 || res.status === 403) throw new ConnectorError(`authentication refused by supplier (HTTP ${res.status}) — check credentials`);
  if (!res.ok) throw new ConnectorError(`HTTP ${res.status} from supplier`);
  return res;
}

export function requireEndpoint(ctx: ConnectorContext): string {
  if (!ctx.endpointUrl) throw new ConnectorError("no endpoint URL configured");
  let u: URL;
  try {
    u = new URL(ctx.endpointUrl);
  } catch {
    throw new ConnectorError("invalid endpoint URL");
  }
  if (!["https:", "http:"].includes(u.protocol)) throw new ConnectorError("endpoint must be http(s)");
  // Basic SSRF guard: supplier endpoints must be public hosts.
  const h = u.hostname;
  if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h) || h === "::1" || h.endsWith(".internal"))
    throw new ConnectorError("endpoint must be a public host");
  return u.toString();
}
