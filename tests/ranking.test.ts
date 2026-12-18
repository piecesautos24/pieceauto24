import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_WEIGHTS, deriveAvailability, rankOffers, type OfferInput } from "../src/lib/sourcing/ranking";

const now = new Date("2026-06-01T12:00:00Z");
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600_000);
const offer = (o: Partial<OfferInput> & { id: string }): OfferInput => ({
  purchasePrice: 100, stockQty: 10, deliveryDays: 2, supplierDefaultDeliveryDays: 3, reliability: 80,
  stockUpdatedAt: hoursAgo(1), isAvailable: true, supplierActive: true, ...o,
});
const opts = { staleAfterHours: 24, limitedThreshold: 3, now };

test("cheapest is not automatically best: stock, delay and reliability count", () => {
  const ranked = rankOffers(
    [
      offer({ id: "cheap-slow-unreliable", purchasePrice: 95, stockQty: 1, deliveryDays: 10, reliability: 30 }),
      offer({ id: "balanced", purchasePrice: 100, stockQty: 20, deliveryDays: 1, reliability: 95 }),
    ],
    DEFAULT_WEIGHTS,
    { staleAfterHours: 24, now },
  );
  assert.equal(ranked[0].id, "balanced");
});

test("price dominates when other criteria are equal", () => {
  const ranked = rankOffers([offer({ id: "a", purchasePrice: 110 }), offer({ id: "b", purchasePrice: 90 })], DEFAULT_WEIGHTS, { staleAfterHours: 24, now });
  assert.equal(ranked[0].id, "b");
});

test("ineligible offers (inactive supplier, missing, insufficient stock) rank last with score 0", () => {
  const ranked = rankOffers(
    [
      offer({ id: "inactive", purchasePrice: 50, supplierActive: false }),
      offer({ id: "gone", purchasePrice: 50, isAvailable: false }),
      offer({ id: "short", purchasePrice: 50, stockQty: 1 }),
      offer({ id: "ok", purchasePrice: 120 }),
    ],
    DEFAULT_WEIGHTS,
    { staleAfterHours: 24, qtyNeeded: 2, now },
  );
  assert.equal(ranked[0].id, "ok");
  assert.ok(ranked.slice(1).every((o) => !o.eligible && o.score === 0));
});

test("stale offers are flagged and penalised", () => {
  const ranked = rankOffers([offer({ id: "stale", stockUpdatedAt: hoursAgo(48) }), offer({ id: "fresh" })], DEFAULT_WEIGHTS, { staleAfterHours: 24, now });
  assert.equal(ranked[0].id, "fresh");
  assert.equal(ranked[1].isStale, true);
});

test("availability: fresh stock → IN_STOCK / LIMITED", () => {
  assert.equal(deriveAvailability([offer({ id: "a", stockQty: 10 })], opts).availability, "IN_STOCK");
  assert.equal(deriveAvailability([offer({ id: "a", stockQty: 2 })], opts).availability, "LIMITED");
});

test("availability: stale stock is NEVER shown as in stock (→ ON_ORDER)", () => {
  const r = deriveAvailability([offer({ id: "a", stockQty: 500, stockUpdatedAt: hoursAgo(30) })], opts);
  assert.equal(r.availability, "ON_ORDER");
  assert.ok((r.deliveryDaysMin ?? 0) > 2);
});

test("availability: nothing usable → OUT_OF_STOCK", () => {
  const r = deriveAvailability([offer({ id: "a", stockQty: 0 }), offer({ id: "b", supplierActive: false }), offer({ id: "c", isAvailable: false })], opts);
  assert.deepEqual(r, { availability: "OUT_OF_STOCK", deliveryDaysMin: null, deliveryDaysMax: null });
});
