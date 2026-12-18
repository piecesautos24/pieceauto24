import { test } from "node:test";
import assert from "node:assert/strict";
import { mapRecord, parseNumber, requireEndpoint, DEFAULT_MAPPING } from "../src/lib/suppliers/connectors/mapping";
import { parseCsvOffers } from "../src/lib/suppliers/connectors/csv";
import { parseXmlOffers } from "../src/lib/suppliers/connectors/xml";
import type { ConnectorContext } from "../src/lib/suppliers/connectors/types";
import { normalizeRef } from "../src/lib/refs";
import { decryptJson, encryptJson } from "../src/lib/crypto";

test("number parsing handles local formats", () => {
  assert.equal(parseNumber("45,500"), 45.5);
  assert.equal(parseNumber("1 234,50 DT"), 1234.5);
  assert.equal(parseNumber("1,234.50"), 1234.5);
  assert.equal(parseNumber("1.234,50"), 1234.5);
  assert.equal(parseNumber(12), 12);
  assert.ok(Number.isNaN(parseNumber("abc")));
});

test("reference normalisation matches OEM numbers written differently", () => {
  assert.equal(normalizeRef("5Q0 698 151 B"), normalizeRef("5q0-698.151b"));
});

test("CSV import with custom mapping, semicolons and per-row errors", () => {
  const csv = "\uFEFFRef;Designation;Prix HT;Qte;OEM\nA1;Filtre à huile;12,500;8;03L115562|03L 115 466\nA2;Sans prix;;3;\nA3;Bougie;7,2;0;\n";
  const r = parseCsvOffers(csv, { mapping: { sku: "Ref", name: "Designation", price: "Prix HT", stock: "Qte", oem: "OEM" } });
  assert.equal(r.offers.length, 2);
  assert.deepEqual(r.offers[0].oemRefs, ["03L115562", "03L 115 466"]);
  assert.equal(r.offers[0].purchasePrice, 12.5);
  assert.equal(r.offers[1].stockQty, 0);
  assert.equal(r.errors.length, 1);
  assert.match(r.errors[0].message, /A2: invalid price/);
});

test("XML import with item path and nested fields", () => {
  const xml = `<?xml version="1.0"?><feed><products>
    <product><code>X1</code><title>Disque</title><pricing><net>55.000</net></pricing><qty>4</qty></product>
    <product><code>X2</code><title>Plaquettes</title><pricing><net>40</net></pricing><qty>1</qty></product>
  </products></feed>`;
  const r = parseXmlOffers(xml, { itemPath: "feed.products.product", mapping: { sku: "code", name: "title", price: "pricing.net", stock: "qty" } });
  assert.equal(r.offers.length, 2);
  assert.equal(r.offers[0].purchasePrice, 55);
  assert.equal(r.offers[1].supplierSku, "X2");
});

test("records without SKU or name are rejected", () => {
  assert.throws(() => mapRecord({ name: "x", price: 1, stock: 1 }, DEFAULT_MAPPING, {}));
  assert.throws(() => mapRecord({ sku: "a", price: 1, stock: 1 }, DEFAULT_MAPPING, {}));
});

test("endpoint guard refuses private / local hosts (SSRF) and non-http schemes", () => {
  const ctx = (endpointUrl: string | null) => ({ endpointUrl }) as unknown as ConnectorContext;
  for (const u of ["http://localhost/x", "http://127.0.0.1/", "http://10.0.0.5/", "http://192.168.1.2/", "http://169.254.169.254/latest", "file:///etc/passwd"]) {
    assert.throws(() => requireEndpoint(ctx(u)), Error, u);
  }
  assert.throws(() => requireEndpoint(ctx(null)));
  assert.equal(requireEndpoint(ctx("https://api.supplier.example/v1")), "https://api.supplier.example/v1");
});

test("supplier credentials are encrypted (AES-GCM) and tamper-evident", () => {
  process.env.APP_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
  const enc = encryptJson({ apiKey: "secret-123" })!;
  assert.ok(!enc.includes("secret-123"));
  assert.deepEqual(decryptJson(enc), { apiKey: "secret-123" });
  const [iv, tag, data] = enc.split(".");
  const flipped = Buffer.from(data, "base64"); flipped[0] ^= 1;
  const tampered = [iv, tag, flipped.toString("base64")].join(".");
  assert.throws(() => decryptJson(tampered));
});
