# PieceAuto24 — Architecture

## 1. Overview

A single Next.js application (App Router) with two separate interfaces, plus a background worker:

```
                 ┌──────────────────────── Next.js app ────────────────────────┐
 Customer ──────►│ (store) storefront  — server components, customer-safe DTOs │
                 │ /admin  back-office — requireAdmin() in layout + every action│
                 │ server actions (mutations) · /api/vehicles (selector data)  │
                 └───────────────┬───────────────────────────────┬─────────────┘
                                 │ Prisma                         │ enqueue / "Sync now" (after())
                           ┌─────▼──────┐                  ┌──────▼───────────────┐
                           │ PostgreSQL │◄─────────────────│ sync worker          │
                           └────────────┘   SyncJob queue  │ scheduler + connectors│──► supplier APIs / feeds
                                            (SKIP LOCKED)  └──────────────────────┘    (authorised only)
```

| Layer | Location |
|---|---|
| Storefront pages | `src/app/(store)/**` |
| Admin pages | `src/app/admin/**` (layout calls `requireAdmin()`, `robots: noindex`, `force-dynamic`) |
| Mutations | server actions in `src/app/actions/*` (customer) and `src/app/admin/actions/*` (each starts with `assertAdmin()`) |
| Customer-safe queries | `src/lib/catalog/queries.ts` — never selects offers, suppliers or costs |
| Internal sourcing | `src/lib/sourcing/*` (ranking is pure, `service.ts` reads offers — admin only) |
| Pricing | `src/lib/pricing/engine.ts` (pure) + `service.ts` (repricing) |
| Supplier integrations | `src/lib/suppliers/connectors/*` + `src/lib/suppliers/sync.ts` |
| Orders | `src/lib/orders/service.ts` (checkout, status machine, verification gate) |
| i18n | `src/lib/i18n/*` — typed dictionaries `fr` (reference), `ar`, `en`; locale cookie |
| UI kit | `src/components/ui/*` + feature folders (`product`, `vehicle`, `catalog`, `cart`, `checkout`, `account`, `admin`, `layout`, `brand`) |
| Worker | `scripts/sync-worker.ts` |

### Cross-cutting decisions

- **Server components by default.** Data is read on the server; client components are small
  islands (selectors, basket controls, checkout steps, admin forms). Filters on the results page are
  a plain GET form, so search works without JavaScript.
- **Sessions:** random 32-byte token in an `httpOnly`, `SameSite=Lax`, `Secure` (prod) cookie; only its
  SHA-256 is stored (`Session` table), 30-day expiry. Passwords: bcrypt. Login is rate limited and
  constant-time for unknown e-mails. Middleware only checks cookie presence for fast redirects —
  the real checks are `requireUser/requireAdmin/assertAdmin` on the server.
- **i18n:** locale in the `pa24_locale` cookie (also saved on the user profile), `<html lang dir>` set
  server-side so Arabic is RTL from the first byte; content tables have `nameFr/nameAr/nameEn`.
  The admin vocabulary is only sent to the browser inside the admin layout.
- **Theme:** `pa24_theme` cookie → `dark` class on `<html>`, no flash. Tokens in `globals.css`
  (white / #111111 / #FF6B00 / #F5F5F5; charcoal dark mode).
- **Money:** `Decimal(12,3)` (Tunisian dinar, millimes). Displayed as `1 234,500 DT` / `د.ت`.

## 2. Data model (Prisma, `prisma/schema.prisma`)

```
User ─┬─ Session            Role: CUSTOMER | ADMIN  (Customers & Admins = Users with a role)
      ├─ Address
      ├─ Cart ── CartItem ── Product
      └─ Order ─┬─ OrderItem ── (Product, Supplier, SupplierOffer)   ← internal sourcing fields
                ├─ Payment              (status, refundedAmount)
                └─ OrderStatusHistory

VehicleBrand ── VehicleModel (series, years) ── Engine (fuel, code, hp, years)
                                                   │
Category (tree, FR/AR/EN) ── Product ── ProductCompatibility (source, verified)
PartBrand ───────────────────┘   ├── ProductReference (OEM | MANUFACTURER | EAN | INTERNAL, normalised)
                                 ├── ProductImage
                                 └── SupplierOffer ── StockRecord (history)
                                          │
Supplier ── SupplierConnector (type, endpoint, credentialsEnc, config JSON, connection status)
   ├── SyncJob (queue)  └── SyncLog (counts + errors)

PricingRule (GLOBAL | CATEGORY | BRAND | PRODUCT) · DeliveryMethod · PaymentMethod · Setting (JSON)
```

Key points:

- **Many suppliers per product:** `SupplierOffer` is unique per `(supplierId, supplierSku)` and points
  to one `Product`. Purchase price, stock, delivery days, `stockUpdatedAt`, `lastSeenAt`, match method.
- **Purchase vs selling price are separate.** `Product.sellingPrice` is computed (with
  `referenceOfferId`, `pricedAt`); `priceOverride` and `promoPrice/StartsAt/EndsAt` are admin inputs.
  `OrderItem.unitPrice` (customer) and `unitCost` (internal) are snapshots taken at order time.
- **Compatibility** records carry a `source` (`OEM_DATA`, `SUPPLIER_DATA`, `MANUAL_VERIFIED`) and
  `verified`. Only verified rows make a product appear as compatible with a vehicle.
- **Credentials** are AES-256-GCM encrypted (`APP_ENCRYPTION_KEY`) in `SupplierConnector.credentialsEnc`
  and are never sent back to the browser (the form only shows “credentials stored”).
- **Demo data** is flagged (`Product.isDemo`, `Supplier.isDemo`, connector type `DEMO`, setting `demoMode`).

## 3. Page map

**Storefront** — `/` home (hero + 4-step vehicle selector + reference search, popular brands,
categories, best-sellers, new, offers, why us) · `/search?q=&cat=&brand=&min=&max=&avail=&cond=&sort=` ·
`/categories`, `/c/[slug]` · `/brands` → `/brands/[brand]` → `/brands/[brand]/[model]` (years & engines)
→ `/vehicle/[engineId]` (category navigation for that vehicle) · `/p/[slug]` product page ·
`/cart` · `/checkout` (info → address → delivery → payment → review) → `/checkout/success/[number]` ·
`/login`, `/register` · `/account` (overview), `/account/orders[/number]` (tracking, re-order),
`/account/addresses`, `/account/profile` · `/info/[about|terms|privacy|delivery|returns|faq]`.

**Admin** — `/admin` dashboard · `/admin/orders[/id]` · `/admin/sourcing` (search as a customer,
see every supplier offer) · `/admin/products[/id]` · `/admin/catalog` (categories, part brands,
vehicles) · `/admin/suppliers[/new|/id]` · `/admin/sync` · `/admin/pricing` · `/admin/customers` ·
`/admin/settings` (payment & delivery methods, supplier-selection weights, stock freshness, store
contact, demo mode).

## 4. Business logic

### Product matching (`sync.ts → matchProduct`)
Incoming offers are matched in this order: existing offer by supplier SKU → **EAN** → **part brand +
manufacturer reference** → **OEM reference** (only if it identifies exactly one product). References
are normalised (`5Q0 698 151 B` = `5q0698151b`). Unmatched offers create a `PENDING_REVIEW` product,
never shown to customers until an admin activates it or attaches the offer to an existing product.

### Pricing (`pricing/engine.ts`)
Rule selection: **product > part brand > category (deepest first) > global**. Price =
`cost × (1 + markup%) + fixed`, raised to the minimum profit and minimum margin, then rounded *up* to
the configured step. Customer price = **manual override > active promotion > computed price**.
Every sync reprices the touched products from their *reference offer* (the recommended supplier),
so prices follow purchase-price changes automatically unless an override exists.

### Supplier recommendation (`sourcing/ranking.ts`)
Weighted score (defaults: price 40, stock 20, delivery 20, reliability 15, freshness 5 — editable in
Settings). Offers from inactive suppliers, missing from the last full sync or with insufficient
stock are ineligible. The admin can override the choice per order line (`supplierSelection = MANUAL`).

### Stock freshness & verification
- An offer older than `staleAfterHours` (default 24 h) is **stale**. Only fresh stock can be shown to
  customers as *In stock* / *Limited stock*; stale-only products are shown as *Available on order*
  with a longer delivery estimate. Out-of-sync offers become unavailable.
- Every order line starts **UNVERIFIED**. The admin verifies it — live check through the connector
  when it supports it, otherwise manual confirmation after contacting the supplier.
  **An order cannot move to CONFIRMED until every line is CONFIRMED** (enforced in
  `changeOrderStatus`, not just in the UI).
- Order status machine: Pending → Confirmed → Processing → Ordered from supplier → Ready for delivery →
  Shipped → Delivered; Cancelled from any non-final state. Every change is logged in the history.

### Confidentiality
Customer-facing queries use explicit `select`s without offers/suppliers/costs; the customer order
page selects only customer fields. An automated scan of storefront HTML (supplier names, supplier
SKUs, purchase prices, internal field names) found no leaks.

## 5. Supplier integration strategy

Each supplier has one **connector** (`SupplierConnector` interface: `testConnection`, `fetchOffers`,
optional `checkAvailability`, declared `capabilities`). Adding a supplier is configuration, not code,
when it fits a generic connector; a bespoke API gets a new file in `connectors/` registered in
`connectors/index.ts`.

| Type | Use | Notes |
|---|---|---|
| `REST_API` | Official supplier API | Auth: bearer / basic / custom header / query param; JSON path to items; pagination; optional live availability endpoint |
| `XML_FEED` | XML price/stock feed | Item path + field mapping |
| `CSV_FEED` | CSV feed URL or uploaded export | Delimiter auto-detect, BOM, local number formats |
| `DATABASE_IMPORT` | Supplier-provided database/export files | Uploaded in the admin (≤ 20 MB) |
| `MANUAL` | No integration | Offers attached by hand |
| `DEMO` | Development only | Fictional local data |

All connectors map supplier fields to one `NormalizedOffer` via a configurable **field mapping**
(JSON in the supplier form). Rows that fail validation are logged per SKU without aborting the sync.

**Authorised access only.** Connectors call endpoints the supplier provides, with credentials the
supplier issues. There is no scraping, no bypassing of authentication, captchas or anti-bot systems.
Endpoints must be public `http(s)` hosts (basic SSRF guard), requests time out, and 401/403 responses
are reported as credential problems.

**Synchronisation.** `SyncJob` is a database-backed queue (`FOR UPDATE SKIP LOCKED`), so several
workers can run safely. The worker schedules suppliers whose `syncFrequencyMinutes` has elapsed,
re-queues stuck jobs and processes the queue. “Synchroniser maintenant” enqueues and starts the job
right after the response. Each run writes a `SyncLog` (received, imported, updated, new, unavailable,
errors) and updates the supplier's connection status. Full-snapshot feeds mark offers missing from
the feed as unavailable.

## 6. Known limitations

- **No real supplier has been connected or tested.** Only the demo connector produces data.
- Search filters/sorts in memory over at most 3,000 candidates per query; for a very large catalogue
  move to PostgreSQL full-text / trigram indexes or a search engine.
- The login rate limiter is in-memory (per instance).
- Images are URLs (no upload/storage provider wired yet); products without an image show a category
  pictogram.
- No online payment gateway (by design); payment methods are cash on delivery / manual.
- E-mail/SMS notifications are not sent; the admin contacts customers via mailto/tel/WhatsApp links.
- Because the storefront streams (loading UI), an unknown product URL renders the not-found page
  with `noindex` but an HTTP 200 status in production.
