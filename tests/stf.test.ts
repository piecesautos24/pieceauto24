import { test } from "node:test";
import assert from "node:assert/strict";
import { cookieHeader, isAuthRequired, matchesReference, mergeCookies, promoActive, stfNetPrice, stfStock, stfToOffer } from "../src/lib/suppliers/connectors/stf";
import { getConnector } from "../src/lib/suppliers/connectors";

const NOW = new Date("2026-12-22T12:00:00Z");

test("STF driver is selected from a REST_API config", () => {
  assert.equal(getConnector("REST_API", { driver: "stf_b2b" }).capabilities.referenceLookup, true);
  assert.notEqual(getConnector("REST_API", {}).capabilities.referenceLookup, true);
});

test("STF net price: promo inside its dates, else net field, else base minus client discount", () => {
  assert.equal(stfNetPrice({ price_ht: "7,837", remise: 0 }, {}, NOW), 7.837);
  assert.equal(stfNetPrice({ price_ht: "10.000", remise: "15" }, {}, NOW), 8.5);
  assert.equal(stfNetPrice({ price_ht: 10, net_ht: "9.1" }, {}, NOW), 9.1);
  const promo = { price_ht: 6.6, has_promotion: 1, special_price_ht: "5.954", promotion_start: "2026-12-01", promotion_end: "2026-12-31" };
  assert.ok(promoActive(promo, NOW));
  assert.equal(stfNetPrice(promo, {}, NOW), 5.954);
  assert.equal(stfNetPrice({ ...promo, promotion_end: "2026-12-10" }, {}, NOW), 6.6);
  assert.ok(Number.isNaN(stfNetPrice({ designation: "x" }, {}, NOW)));
});

test("STF stock values", () => {
  assert.equal(stfStock({ stock: "12" }), 12);
  assert.equal(stfStock({ stock_available: true }), 1);
  assert.equal(stfStock({ quantite: "Disponible" }), 1);
  assert.equal(stfStock({ stock: "Indisponible" }), 0);
  assert.equal(stfStock({}), 0);
});

test("STF item → offer, photos off by default, origin refs kept", () => {
  const o = stfToOffer({ reference: "590200", designation: "COURROIE", brand: "Hutchinson", price_ht: "7.837", stock: 3, referenceOrigine: "5750.QS; 590200", photo_url: "https://stfparts.com/p.jpg" }, {}, NOW);
  assert.equal(o.supplierSku, "590200");
  assert.equal(o.manufacturerRef, "590200");
  assert.equal(o.brand, "Hutchinson");
  assert.deepEqual(o.oemRefs, ["5750.QS"]);
  assert.equal(o.imageUrl, null);
  assert.equal(stfToOffer({ reference: "A", price_ht: 1, photo_url: "https://x/p.jpg" }, { importPhotos: true }, NOW).imageUrl, "https://x/p.jpg");
  assert.throws(() => stfToOffer({ reference: "B" }, {}, NOW), /invalid price/);
});

test("STF reference matching and session helpers", () => {
  assert.ok(matchesReference({ reference: "AS 203190" }, "as203190"));
  assert.ok(matchesReference({ reference: "X", referenceOrigine: "0830.A6" }, "0830 A6"));
  assert.ok(!matchesReference({ reference: "SAS2300035" }, "590200"));
  const jar = mergeCookies(new Map(), ["PHPSESSID=abc; path=/; HttpOnly", "other=1; Max-Age=3600"]);
  assert.equal(cookieHeader(jar), "PHPSESSID=abc; other=1");
  mergeCookies(jar, ["other=deleted; Max-Age=0"]);
  assert.equal(cookieHeader(jar), "PHPSESSID=abc");
  assert.ok(isAuthRequired(200, { ok: false, reason: "AUTH_REQUIRED" }));
  assert.ok(!isAuthRequired(200, { ok: true, items: [] }));
});
