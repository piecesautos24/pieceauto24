import { test } from "node:test";
import assert from "node:assert/strict";
import { computeSellingPrice, customerPrice, selectRule, type RuleInput } from "../src/lib/pricing/engine";

const base = { name: "r", fixedMarkup: 0 } as const;
const rules: RuleInput[] = [
  { ...base, id: "g", scope: "GLOBAL", markupPercent: 25 },
  { ...base, id: "cat-root", scope: "CATEGORY", categoryId: "brakes", markupPercent: 30 },
  { ...base, id: "cat-leaf", scope: "CATEGORY", categoryId: "pads", markupPercent: 35 },
  { ...base, id: "brand", scope: "BRAND", partBrandId: "brembo", markupPercent: 22 },
  { ...base, id: "prod", scope: "PRODUCT", productId: "p1", markupPercent: 10 },
  { ...base, id: "off", scope: "PRODUCT", productId: "p2", markupPercent: 99, isActive: false },
];

test("spec example: 100 DT + 25% = 125 DT", () => {
  const r = computeSellingPrice(100, rules[0]);
  assert.equal(r.price, 125);
  assert.equal(r.profit, 25);
  assert.equal(r.marginPercent, 20);
});

test("rule priority: product > brand > deepest category > root category > global", () => {
  assert.equal(selectRule(rules, { productId: "p1", partBrandId: "brembo", categoryPath: ["pads", "brakes"] }).id, "prod");
  assert.equal(selectRule(rules, { productId: "x", partBrandId: "brembo", categoryPath: ["pads", "brakes"] }).id, "brand");
  assert.equal(selectRule(rules, { productId: "x", partBrandId: "bosch", categoryPath: ["pads", "brakes"] }).id, "cat-leaf");
  assert.equal(selectRule(rules, { productId: "x", categoryPath: ["discs", "brakes"] }).id, "cat-root");
  assert.equal(selectRule(rules, { productId: "x", categoryPath: ["filters"] }).id, "g");
});

test("inactive rules are ignored", () => {
  assert.equal(selectRule(rules, { productId: "p2", categoryPath: [] }).id, "g");
});

test("fixed markup, minimum profit and minimum margin", () => {
  assert.equal(computeSellingPrice(100, { ...base, id: "a", scope: "GLOBAL", markupPercent: 30, fixedMarkup: 2 }).price, 132);
  assert.equal(computeSellingPrice(10, { ...base, id: "b", scope: "GLOBAL", markupPercent: 10, minProfitAmount: 4 }).price, 14);
  const m = computeSellingPrice(100, { ...base, id: "c", scope: "GLOBAL", markupPercent: 5, minMarginPercent: 20 });
  assert.equal(m.price, 125);
  assert.ok(m.marginPercent >= 20);
});

test("rounding always rounds up and keeps exact steps", () => {
  const rule = { ...base, id: "r", scope: "GLOBAL" as const, markupPercent: 25, roundTo: 0.5 };
  assert.equal(computeSellingPrice(100, rule).price, 125);
  assert.equal(computeSellingPrice(100.1, rule).price, 125.5);
});

test("customer price: manual override > active promo > computed", () => {
  const now = new Date("2026-06-01");
  const p = { sellingPrice: 100, priceOverride: null, promoPrice: null, promoStartsAt: null, promoEndsAt: null };
  assert.deepEqual(customerPrice(p, now), { price: 100, regularPrice: null, onPromo: false });
  assert.equal(customerPrice({ ...p, priceOverride: 90 }, now).price, 90);
  const promo = customerPrice({ ...p, priceOverride: 90, promoPrice: 80 }, now);
  assert.deepEqual(promo, { price: 80, regularPrice: 90, onPromo: true });
  assert.equal(customerPrice({ ...p, promoPrice: 80, promoEndsAt: new Date("2026-05-01") }, now).price, 100, "expired promo");
  assert.equal(customerPrice({ ...p, promoPrice: 80, promoStartsAt: new Date("2026-07-01") }, now).price, 100, "future promo");
  assert.equal(customerPrice({ ...p, promoPrice: 120 }, now).price, 100, "promo above regular price ignored");
});
