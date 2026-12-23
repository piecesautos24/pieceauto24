// Limits for checking a supplier live while a customer looks at the shop (search or product page).
// Kept free of server imports so they can be tested alone.

/** An offer checked less than this long ago is not asked again (shared by every visitor and server). */
export const LIVE_FRESH_MS = 30 * 60_000;
/** At most this many supplier references asked for one page view. */
export const LIVE_MAX_PER_VIEW = 3;
/** One visitor (IP) may trigger at most this many supplier requests per window. */
export const LIVE_PER_VISITOR = 20;
export const LIVE_WINDOW_MS = 10 * 60_000;
/** The page waits at most this long for the supplier, then shows what it already has. */
export const LIVE_TIME_BUDGET_MS = 6_000;

/** Offers whose stock is older than LIVE_FRESH_MS, oldest first, at most LIVE_MAX_PER_VIEW. */
export function pickStaleOffers<T extends { id: string; stockUpdatedAt: Date | null }>(offers: T[], now = Date.now()): T[] {
  return offers
    .filter((o) => !o.stockUpdatedAt || now - o.stockUpdatedAt.getTime() >= LIVE_FRESH_MS)
    .sort((a, b) => (a.stockUpdatedAt?.getTime() ?? 0) - (b.stockUpdatedAt?.getTime() ?? 0))
    .slice(0, LIVE_MAX_PER_VIEW);
}

/** Sliding-window counter per visitor (per server instance). */
export class VisitorLimiter {
  private hits = new Map<string, number[]>();
  private limit: number;
  private windowMs: number;
  constructor(limit = LIVE_PER_VISITOR, windowMs = LIVE_WINDOW_MS) {
    this.limit = limit;
    this.windowMs = windowMs;
  }

  /** How many of `wanted` requests this visitor may still make now; records them. */
  take(visitor: string, wanted: number, now = Date.now()): number {
    const recent = (this.hits.get(visitor) ?? []).filter((t) => now - t < this.windowMs);
    const allowed = Math.max(0, Math.min(wanted, this.limit - recent.length));
    for (let i = 0; i < allowed; i++) recent.push(now);
    if (recent.length) this.hits.set(visitor, recent);
    else this.hits.delete(visitor);
    if (this.hits.size > 5000) this.hits.clear(); // keep memory bounded
    return allowed;
  }
}
