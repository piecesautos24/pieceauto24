// STF (stfparts.com) B2B connector — uses PieceAuto24's OWN STF client account (code client + password
// typed by the admin, stored encrypted). There is no official STF API: this signs in like the STF web page
// does and calls the same search endpoint the catalogue page uses, one reference at a time.
//
// Usage rules built in (keep it light — the account belongs to us, STF can close it if it sees abuse):
//   • lookup by reference only — never crawls the catalogue;
//   • results cached (default 30 min), at most one request per second, STF's retry_after is respected;
//   • the session is reused and re-opened only when STF answers AUTH_REQUIRED;
//   • after a refused sign-in, no new attempt for 15 min (avoids locking the account);
//   • STF photos are NOT imported by default (STF's site says its photos may not be reproduced).
//
// Selected with connector type REST_API + config { "driver": "stf_b2b" } so no database migration is needed.
import { createHash } from "node:crypto";
import { normalizeRef } from "../../refs";
import { ConnectorError, type AvailabilityCheck, type ConnectorContext, type FetchResult, type NormalizedOffer, type SupplierConnector } from "./types";
import { parseNumber, requireEndpoint } from "./mapping";
import type { StfConfig } from "./stf-template";

export { STF_DRIVER, STF_TEMPLATE, type StfConfig } from "./stf-template";

const DEFAULT_BASE = "https://stfparts.com/";
const LOGIN_BLOCK_MS = 15 * 60_000;
const UA = "PieceAuto24-SupplierSync/1.0";


// ───────────────────────────── Pure helpers (tested) ─────────────────────────────

export type StfItem = Record<string, unknown>;

function first(it: StfItem, keys: (string | undefined)[]): unknown {
  for (const k of keys) {
    if (!k) continue;
    const v = it[k];
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return undefined;
}

function text(v: unknown): string | null {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
}

function truthy(v: unknown): boolean {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  const s = String(v ?? "").trim().toLowerCase();
  return ["1", "true", "yes", "oui", "y", "o"].includes(s);
}

/** Promotion counts only inside its dates (when given). */
export function promoActive(it: StfItem, now = new Date()): boolean {
  if (!truthy(it.has_promotion) && !it.promotion_id) return false;
  const start = text(it.promotion_start);
  const end = text(it.promotion_end);
  if (start && !Number.isNaN(Date.parse(start)) && now < new Date(start)) return false;
  if (end && !Number.isNaN(Date.parse(end))) {
    const e = new Date(end);
    if (/^\d{4}-\d{2}-\d{2}$/.test(end)) e.setUTCHours(23, 59, 59, 999); // date only = whole day
    if (now > e) return false;
  }
  return true;
}

/** Net purchase price HT for our account: promo price → net field → base price minus client discount. */
export function stfNetPrice(it: StfItem, cfg: StfConfig = {}, now = new Date()): number {
  const f = cfg.fields ?? {};
  if (promoActive(it, now)) {
    const promo = parseNumber(it.special_price_ht);
    if (promo > 0) return promo;
  }
  const net = parseNumber(first(it, [f.net, "net_ht", "prix_net_ht", "price_net_ht", "net_price_ht", "prix_net", "net_price"]));
  if (net > 0) return net;
  const base = parseNumber(first(it, [f.price, "price_ht", "prix_ht", "prix_vente_ht", "pv_ht", "prix", "price"]));
  if (!(base > 0)) return NaN;
  const disc = parseNumber(first(it, [f.discount, "remise", "remise_client", "client_discount", "discount", "taux_remise"]));
  const pct = disc > 0 && disc < 100 ? disc : 0;
  return Math.round(base * (1 - pct / 100) * 1000) / 1000;
}

/** Stock: a number when STF gives one; yes/no style values → 1/0; anything else → 0. */
export function stfStock(it: StfItem, cfg: StfConfig = {}): number {
  const v = first(it, [cfg.fields?.stock, "stock", "stock_available", "quantite"]);
  if (v === undefined) return 0;
  if (typeof v === "boolean") return v ? 1 : 0;
  const n = parseNumber(v);
  if (Number.isFinite(n)) return Math.max(0, Math.floor(n));
  const s = String(v).toLowerCase();
  if (/(^|\s)(disponible|en stock|oui|yes|dispo)(\s|$)/.test(s) && !/indisponible|rupture/.test(s)) return 1;
  return 0;
}

export function stfToOffer(it: StfItem, cfg: StfConfig = {}, now = new Date()): NormalizedOffer {
  const ref = text(it.reference);
  if (!ref) throw new ConnectorError('missing "reference"');
  const name = text(it.designation) ?? ref;
  const price = stfNetPrice(it, cfg, now);
  if (!(price > 0)) throw new ConnectorError(`${ref}: invalid price`);
  const oemRaw = first(it, ["referenceOrigine", "origin_reference", "reference_origine"]);
  const oemRefs = (Array.isArray(oemRaw) ? oemRaw.map(String) : String(oemRaw ?? "").split(/[;,|/]/))
    .map((s) => s.trim())
    .filter((s) => s && normalizeRef(s) !== normalizeRef(ref));
  const photo = text(first(it, ["photo_url", "photo", "image_url"]));
  return {
    supplierSku: ref,
    name,
    brand: text(first(it, [cfg.fields?.brand, "brand", "marque", "brand_name", "fabricant", "manufacturer", "equipementier"])),
    manufacturerRef: ref,
    oemRefs: [...new Set(oemRefs)],
    ean: null,
    purchasePrice: price,
    currency: "TND",
    stockQty: stfStock(it, cfg),
    deliveryDays: null,
    categoryHint: null,
    imageUrl: cfg.importPhotos && photo && /^https:\/\//i.test(photo) ? photo : null,
    description: null,
  };
}

/** Does this STF item correspond to the searched reference (own ref or one of its origin refs)? */
export function matchesReference(it: StfItem, query: string): boolean {
  const q = normalizeRef(query);
  if (!q) return false;
  if (normalizeRef(text(it.reference)) === q) return true;
  const oem = first(it, ["referenceOrigine", "origin_reference", "reference_origine"]);
  return String(oem ?? "")
    .split(/[;,|/]/)
    .some((s) => normalizeRef(s) === q);
}

/** Merge Set-Cookie headers into a cookie jar (name → value). Deleted cookies are removed. */
export function mergeCookies(jar: Map<string, string>, setCookies: string[]) {
  for (const sc of setCookies) {
    const [pair, ...attrs] = sc.split(";");
    const eq = pair.indexOf("=");
    if (eq <= 0) continue;
    const name = pair.slice(0, eq).trim();
    const value = pair.slice(eq + 1).trim();
    const expired = attrs.some((a) => /^\s*max-age\s*=\s*(0|-\d+)\s*$/i.test(a)) || value === "" || value === "deleted";
    if (expired) jar.delete(name);
    else jar.set(name, value);
  }
  return jar;
}

export function cookieHeader(jar: Map<string, string>) {
  return [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
}

/** STF JSON answers: { ok, items, reason, retry_after, error }. */
export type StfAnswer = { ok?: boolean; items?: unknown; reason?: string; retry_after?: number; error?: string };

export function isAuthRequired(status: number, body: StfAnswer | null) {
  return status === 401 || status === 403 || body?.reason === "AUTH_REQUIRED";
}

// ───────────────────────────── Session, throttle, cache (per server instance) ─────────────────────────────

type Session = { key: string; jar: Map<string, string>; at: number };
const sessions = new Map<string, Session>();
const loginBlockedUntil = new Map<string, { until: number; message: string }>();
const lastRequestAt = new Map<string, number>();
const cache = new Map<string, { at: number; items: StfItem[] }>();

function credKey(ctx: ConnectorContext) {
  return createHash("sha256").update(`${ctx.credentials.username ?? ""}\u0000${ctx.credentials.password ?? ""}`).digest("hex");
}

function cfgOf(ctx: ConnectorContext): StfConfig {
  return ctx.config as StfConfig;
}

function base(ctx: ConnectorContext) {
  const b = requireEndpoint({ ...ctx, endpointUrl: ctx.endpointUrl || DEFAULT_BASE });
  return b.endsWith("/") ? b : b + "/";
}

function abs(ctx: ConnectorContext, path: string) {
  const u = new URL(path, base(ctx));
  if (u.origin !== new URL(base(ctx)).origin) throw new ConnectorError("STF paths must stay on the STF site");
  return u;
}

async function throttle(ctx: ConnectorContext) {
  const gap = Math.max(500, Number(cfgOf(ctx).minIntervalMs ?? 1000));
  const last = lastRequestAt.get(ctx.supplier.id) ?? 0;
  const wait = last + gap - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastRequestAt.set(ctx.supplier.id, Date.now());
}

async function http(ctx: ConnectorContext, url: URL, { jar, ...init }: RequestInit & { jar: Map<string, string> }) {
  await throttle(ctx);
  const headers = new Headers(init.headers);
  headers.set("User-Agent", UA);
  headers.set("Accept", "application/json, text/html;q=0.8, */*;q=0.5");
  if (jar.size) headers.set("Cookie", cookieHeader(jar));
  let res: Response;
  try {
    res = await fetch(url, { ...init, headers, redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(Number(ctx.config.timeoutMs ?? 20000)) });
  } catch (e) {
    throw new ConnectorError(`STF: network error (${(e as Error).message})`);
  }
  mergeCookies(jar, res.headers.getSetCookie?.() ?? []);
  return res;
}

async function readJson(res: Response): Promise<StfAnswer | null> {
  const t = await res.text();
  try {
    const j = JSON.parse(t);
    return j && typeof j === "object" ? (j as StfAnswer) : null;
  } catch {
    return null;
  }
}

async function login(ctx: ConnectorContext): Promise<Session> {
  const cfg = cfgOf(ctx);
  const key = credKey(ctx);
  const blocked = loginBlockedUntil.get(ctx.supplier.id);
  if (blocked && blocked.until > Date.now()) throw new ConnectorError(`${blocked.message} — nouvel essai possible dans ${Math.ceil((blocked.until - Date.now()) / 60_000)} min`);
  const user = ctx.credentials.username?.trim();
  const pass = ctx.credentials.password;
  if (!user || !pass) throw new ConnectorError("STF : saisissez le code client (Utilisateur) et le mot de passe dans le formulaire du fournisseur");
  if (!cfg.loginPath) throw new ConnectorError('STF : "loginPath" (adresse de connexion STF) n\'est pas encore configuré');

  const jar = new Map<string, string>();
  if (cfg.loginPagePath !== null) await http(ctx, abs(ctx, cfg.loginPagePath ?? "/"), { method: "GET", jar });

  const fields: Record<string, string> = { ...(cfg.loginExtraFields ?? {}), [cfg.loginUserField || "login"]: user, [cfg.loginPasswordField || "password"]: pass };
  const json = cfg.loginFormat === "json";
  const origin = new URL(base(ctx)).origin;
  let res = await http(ctx, abs(ctx, cfg.loginPath), {
    method: "POST",
    jar,
    headers: {
      "Content-Type": json ? "application/json" : "application/x-www-form-urlencoded",
      "X-Requested-With": "XMLHttpRequest",
      Origin: origin,
      Referer: base(ctx),
    },
    body: json ? JSON.stringify(fields) : new URLSearchParams(fields).toString(),
  });
  // Follow a few same-site redirects (cookie set on the way).
  for (let i = 0; i < 3 && res.status >= 300 && res.status < 400 && res.headers.get("location"); i++) {
    res = await http(ctx, abs(ctx, res.headers.get("location")!), { method: "GET", jar });
  }
  const body = await readJson(res);
  const refused = res.status === 401 || res.status === 403 || body?.ok === false || (body as { success?: boolean } | null)?.success === false;
  if (refused) {
    const message = `STF a refusé la connexion${body?.error ? ` : ${String(body.error).slice(0, 160)}` : ` (HTTP ${res.status})`}`;
    loginBlockedUntil.set(ctx.supplier.id, { until: Date.now() + LOGIN_BLOCK_MS, message });
    throw new ConnectorError(message);
  }
  if (res.status === 404) throw new ConnectorError(`STF : adresse de connexion introuvable (HTTP 404) — vérifiez "loginPath"`);
  if (res.status >= 400) throw new ConnectorError(`STF : erreur HTTP ${res.status} à la connexion`);
  if (jar.size === 0) throw new ConnectorError("STF : aucun cookie de session reçu après la connexion");
  const s: Session = { key, jar, at: Date.now() };
  sessions.set(ctx.supplier.id, s);
  loginBlockedUntil.delete(ctx.supplier.id);
  return s;
}

async function session(ctx: ConnectorContext) {
  const s = sessions.get(ctx.supplier.id);
  return s && s.key === credKey(ctx) ? s : login(ctx);
}

/** One STF search (cached). Re-opens the session once if STF says it expired. */
export async function stfSearch(ctx: ConnectorContext, query: string): Promise<StfItem[]> {
  const cfg = cfgOf(ctx);
  const q = query.trim();
  if (normalizeRef(q).length < 3) throw new ConnectorError("référence trop courte");
  const ck = `${ctx.supplier.id}|${normalizeRef(q)}`;
  const ttl = Math.max(1, Number(cfg.cacheMinutes ?? 30)) * 60_000;
  const hit = cache.get(ck);
  if (hit && Date.now() - hit.at < ttl) return hit.items;

  const u = abs(ctx, cfg.searchPath ?? "/api/articles.php");
  u.searchParams.set("page", "1");
  u.searchParams.set("limit", String(Math.min(50, Math.max(1, Number(cfg.searchLimit ?? 20)))));
  u.searchParams.set("q", q);

  for (let attempt = 0; attempt < 2; attempt++) {
    const s = await session(ctx);
    const res = await http(ctx, u, { method: "GET", jar: s.jar, headers: { "X-Requested-With": "XMLHttpRequest", Referer: abs(ctx, "/articles-b2b.php").toString() } });
    const body = await readJson(res);
    if (isAuthRequired(res.status, body) || (res.status >= 300 && res.status < 400)) {
      sessions.delete(ctx.supplier.id);
      if (attempt === 0) continue;
      throw new ConnectorError("STF : session refusée juste après la connexion — vérifiez les identifiants et la configuration");
    }
    const retry = Number(body?.retry_after ?? 0);
    if (res.status === 429 || retry > 0) throw new ConnectorError(`STF demande d'attendre ${retry > 0 ? `${retry} s` : "un moment"} avant une nouvelle recherche`);
    if (!res.ok) throw new ConnectorError(`STF : HTTP ${res.status}`);
    if (!body) throw new ConnectorError("STF : réponse non JSON (l'adresse de recherche a peut-être changé)");
    if (body.ok === false) throw new ConnectorError(`STF : ${String(body.error ?? body.reason ?? "recherche refusée").slice(0, 200)}`);
    const items = Array.isArray(body.items) ? (body.items as StfItem[]).filter((x) => x && typeof x === "object") : [];
    cache.set(ck, { at: Date.now(), items });
    return items;
  }
  return [];
}

function toResult(items: StfItem[], ctx: ConnectorContext, query: string | null): FetchResult {
  const cfg = cfgOf(ctx);
  const offers: NormalizedOffer[] = [];
  const errors: FetchResult["errors"] = [];
  for (const it of items) {
    if (query && !cfg.importEquivalents && !matchesReference(it, query)) continue;
    try {
      offers.push(stfToOffer(it, cfg));
    } catch (e) {
      errors.push({ sku: text(it.reference) ?? undefined, message: (e as Error).message });
    }
  }
  return { offers, errors, fullSnapshot: false };
}

// ───────────────────────────── Connector ─────────────────────────────

export const stfConnector: SupplierConnector = {
  type: "REST_API",
  capabilities: { remoteFetch: true, fileImport: false, liveAvailability: true, referenceLookup: true },
  async testConnection(ctx) {
    const ref = cfgOf(ctx).testReference || "590200";
    const items = await stfSearch(ctx, ref);
    return { ok: true, message: `Connecté à STF — recherche « ${ref} » : ${items.length} article(s)` };
  },
  /** Scheduled refresh: only references we already hold from STF (oldest first), a few per run. Never the catalogue. */
  async fetchOffers(ctx) {
    const max = Math.min(20, Math.max(0, Number(cfgOf(ctx).maxRefreshPerRun ?? 5)));
    const refs = (ctx.knownSkus ?? []).slice(0, max);
    const out: FetchResult = { offers: [], errors: [], fullSnapshot: false };
    for (const ref of refs) {
      try {
        const r = toResult(await stfSearch(ctx, ref), ctx, ref);
        out.offers.push(...r.offers.filter((o) => normalizeRef(o.supplierSku) === normalizeRef(ref)));
        out.errors.push(...r.errors);
      } catch (e) {
        out.errors.push({ sku: ref, message: (e as Error).message });
        if (/attendre|refusé|loginPath|identifiants|code client/i.test((e as Error).message)) break; // don't insist
      }
    }
    return out;
  },
  async searchReference(ctx, reference) {
    return toResult(await stfSearch(ctx, reference), ctx, reference);
  },
  async checkAvailability(ctx, skus) {
    const out: AvailabilityCheck = {};
    for (const sku of skus.slice(0, 20)) {
      const items = await stfSearch(ctx, sku);
      const it = items.find((x) => normalizeRef(text(x.reference)) === normalizeRef(sku));
      if (it) {
        const price = stfNetPrice(it, cfgOf(ctx));
        out[sku] = { stockQty: stfStock(it, cfgOf(ctx)), purchasePrice: price > 0 ? price : undefined };
      }
    }
    return out;
  },
};

/** For tests only. */
export function _resetStfState() {
  sessions.clear();
  loginBlockedUntil.clear();
  lastRequestAt.clear();
  cache.clear();
}
