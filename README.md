# PIECEAUTO24 — multi-supplier auto parts marketplace

**One search, multiple suppliers, one clear price for the customer.**

PieceAuto24 is a full-stack marketplace: customers pick their vehicle or search by reference, the
platform aggregates offers from connected suppliers, applies the admin's pricing rules and shows
a single PieceAuto24 price. Supplier identity, purchase prices and margins are visible **only** in
the protected admin.

- Storefront in **French (default)**, **Arabic (RTL)** and **English**, light/dark mode, mobile-first.
- Vehicle navigation (brand → model → year → engine), 13 part categories with sub-categories,
  reference search (OEM / manufacturer / EAN / internal code), filters and sorting.
- Basket, 5-step checkout (cash on delivery / manual payment methods), customer accounts with
  addresses, order history, tracking and re-order.
- Admin: dashboard, orders with sourcing & stock verification, supplier comparison, suppliers &
  connectors, synchronisation, pricing engine, products, catalogue, customers, settings.

See **[ARCHITECTURE.md](ARCHITECTURE.md)** for the architecture, data model, page map and supplier
integration strategy.

## Stack

Next.js 15 (App Router, server components & server actions) · TypeScript · Tailwind CSS v4 ·
PostgreSQL · Prisma · zod · own shadcn-style component kit · lucide icons.

## Getting started

Requirements: Node 20+, PostgreSQL 14+.

```bash
npm install
cp .env.example .env
# set DATABASE_URL, and generate an encryption key for supplier credentials:
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"   # → APP_ENCRYPTION_KEY
npm run db:migrate        # create the schema
npm run db:seed           # demo catalogue, demo suppliers, demo orders, accounts
npm run dev               # http://localhost:3000
npm run worker            # in a second terminal: background supplier synchronisation
```

### Demo accounts (created by the seed — change them before any real use)

| Role | E-mail | Password |
|---|---|---|
| Administrator | `admin@pieceauto24.tn` (or `SEED_ADMIN_EMAIL`) | `Admin@PA24-demo` (or `SEED_ADMIN_PASSWORD`) |
| Customer | `client@demo.tn` | `Client-demo-24` |

The admin lives at **/admin**.

### Scripts

| Script | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run worker` | Sync worker (scheduler + DB-backed job queue). `-- --once` for a single pass, `SYNC_TICK_MS` to change the tick |
| `npm run db:migrate` / `db:deploy` | Prisma migrations (dev / production) |
| `npm run db:seed` / `db:reset` | Seed / reset demo data |
| `npm test` | Unit tests (pricing engine, supplier ranking, stock freshness, CSV/XML parsing, SSRF guard, credential encryption) |
| `npm run lint` | Type check |

## Demo data vs. real data

Everything created by the seed is **demo data** and is labelled as such:

- Products have `isDemo = true`; the three suppliers *Démo Fournisseur Alpha / Beta / Gamma* use the
  `DEMO` connector, which generates **fictional** offers locally (no network). They carry a
  “DÉMO” badge in the admin.
- While the `demoMode` setting is on, the storefront shows a “demo data” banner
  (Admin → Paramètres → Mode démonstration).
- “Exemple — API fournisseur (à configurer)” is a **paused template** showing how a REST supplier is
  configured. It has no credentials and has never been tested.

**No real supplier integration is claimed to work.** The REST / XML / CSV connectors are generic,
configurable implementations; each real supplier must be configured with its documented endpoint,
credentials and field mapping, then validated with *Tester la connexion* and a first manual sync.

## Going to production — checklist

1. Strong unique `APP_ENCRYPTION_KEY` (losing it makes stored supplier credentials unreadable).
2. `npm run db:deploy`; create the real admin (seed with `SEED_ADMIN_*` or promote a user), remove demo accounts.
3. Turn off demo mode, pause/delete the demo suppliers, hide demo products (`isDemo`).
4. Configure delivery & payment methods, store contact details.
5. Run `npm run worker` as a separate long-running process (systemd, PM2, container…).
6. Serve over HTTPS behind a reverse proxy (session cookies are `Secure` in production).
7. Set `ALLOW_INDEXING=true` so search engines can list the store (it is off by default for test sites).
8. Replace the in-memory login rate limiter with a shared store (Redis) if you run several instances.
