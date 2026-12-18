import type { Availability, ProductCondition } from "@prisma/client";
import type { SearchParams } from "./queries";

export type RawParams = Record<string, string | string[] | undefined>;

const arr = (v: string | string[] | undefined) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const numOrUndef = (v: string | undefined) => (v !== undefined && v !== "" && Number.isFinite(Number(v)) ? Number(v) : undefined);

const AV: Availability[] = ["IN_STOCK", "LIMITED", "ON_ORDER", "OUT_OF_STOCK"];
const CO: ProductCondition[] = ["NEW", "USED", "REFURBISHED"];
const SORTS = ["relevance", "price_asc", "price_desc", "availability"] as const;

export function parseSearchParams(sp: RawParams): SearchParams {
  const sort = one(sp.sort);
  return {
    q: one(sp.q)?.slice(0, 100),
    category: one(sp.cat),
    brands: arr(sp.brand).slice(0, 30),
    min: numOrUndef(one(sp.min)),
    max: numOrUndef(one(sp.max)),
    availability: arr(sp.avail).filter((a): a is Availability => AV.includes(a as Availability)),
    conditions: arr(sp.cond).filter((c): c is ProductCondition => CO.includes(c as ProductCondition)),
    sort: SORTS.includes(sort as (typeof SORTS)[number]) ? (sort as SearchParams["sort"]) : "relevance",
    page: Math.max(1, Number(one(sp.page)) || 1),
    allVehicles: one(sp.all) === "1",
  };
}

/** Build a URL keeping current params, with overrides (undefined removes a key). */
export function withParams(base: string, sp: RawParams, over: Record<string, string | undefined>): string {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (!(k in over)) arr(v).forEach((x) => u.append(k, x));
  for (const [k, v] of Object.entries(over)) if (v !== undefined && v !== "") u.set(k, v);
  const s = u.toString();
  return s ? `${base}?${s}` : base;
}
