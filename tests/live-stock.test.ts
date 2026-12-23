import { test } from "node:test";
import assert from "node:assert/strict";
import { LIVE_FRESH_MS, LIVE_MAX_PER_VIEW, VisitorLimiter, pickStaleOffers } from "../src/lib/suppliers/live-stock-rules";

const NOW = Date.parse("2026-12-23T21:00:00Z");

test("live check: only offers older than 30 min, oldest first, at most 3", () => {
  const at = (minAgo: number) => new Date(NOW - minAgo * 60_000);
  const offers = [
    { id: "fresh", stockUpdatedAt: at(5) },
    { id: "a", stockUpdatedAt: at(40) },
    { id: "b", stockUpdatedAt: at(500) },
    { id: "c", stockUpdatedAt: at(31) },
    { id: "d", stockUpdatedAt: at(90) },
  ];
  const picked = pickStaleOffers(offers, NOW).map((o) => o.id);
  assert.deepEqual(picked, ["b", "d", "a"]);
  assert.equal(picked.length, LIVE_MAX_PER_VIEW);
  assert.deepEqual(pickStaleOffers([{ id: "x", stockUpdatedAt: new Date(NOW - LIVE_FRESH_MS + 1000) }], NOW), []);
});

test("live check: one visitor is limited per window", () => {
  const l = new VisitorLimiter(5, 60_000);
  assert.equal(l.take("1.2.3.4", 3, NOW), 3);
  assert.equal(l.take("1.2.3.4", 3, NOW + 1000), 2);
  assert.equal(l.take("1.2.3.4", 1, NOW + 2000), 0);
  assert.equal(l.take("5.6.7.8", 3, NOW + 2000), 3); // another visitor is not affected
  assert.equal(l.take("1.2.3.4", 2, NOW + 61_000), 2); // window passed
});
