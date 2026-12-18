// Development seed — creates DEMO data only (flagged isDemo). Run: npm run db:seed
import { PrismaClient, Prisma, type OrderStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import { DEMO_CATEGORIES, DEMO_PART_BRANDS, DEMO_PRODUCTS, DEMO_VEHICLES, seeded } from "../src/lib/demo/catalog";
import { normalizeRef, slugify } from "../src/lib/refs";

const db = new PrismaClient();
const D = (v: number) => new Prisma.Decimal(v.toFixed(3));

async function main() {
  console.log("Seeding PieceAuto24 demo data…");

  // ── Categories ──
  const catIds = new Map<string, string>();
  for (const [i, cat] of DEMO_CATEGORIES.entries()) {
    const parent = await db.category.upsert({
      where: { slug: cat.slug },
      create: { slug: cat.slug, icon: cat.icon, nameFr: cat.name.fr, nameEn: cat.name.en, nameAr: cat.name.ar, sortOrder: i },
      update: {},
    });
    catIds.set(cat.slug, parent.id);
    for (const [j, ch] of cat.children.entries()) {
      const child = await db.category.upsert({
        where: { slug: ch.slug },
        create: { slug: ch.slug, parentId: parent.id, nameFr: ch.name.fr, nameEn: ch.name.en, nameAr: ch.name.ar, sortOrder: j },
        update: {},
      });
      catIds.set(ch.slug, child.id);
    }
  }

  // ── Part brands ──
  const brandIds = new Map<string, string>();
  for (const name of DEMO_PART_BRANDS) {
    const b = await db.partBrand.upsert({ where: { name }, create: { name, slug: slugify(name) }, update: {} });
    brandIds.set(name, b.id);
  }

  // ── Vehicles ──
  const engineTags: { id: string; tags: string[] }[] = [];
  for (const [i, vb] of DEMO_VEHICLES.entries()) {
    const brand = await db.vehicleBrand.upsert({
      where: { name: vb.name },
      create: { name: vb.name, slug: slugify(vb.name), isPopular: !!vb.popular, sortOrder: i },
      update: {},
    });
    for (const vm of vb.models) {
      const model = await db.vehicleModel.upsert({
        where: { brandId_slug: { brandId: brand.id, slug: slugify(vm.name) } },
        create: { brandId: brand.id, name: vm.name, series: vm.series, slug: slugify(vm.name), yearFrom: vm.from, yearTo: vm.to },
        update: {},
      });
      for (const e of vm.engines) {
        let engine = await db.engine.findFirst({ where: { modelId: model.id, name: e.name, powerHp: e.hp } });
        if (!engine) {
          engine = await db.engine.create({
            data: { modelId: model.id, name: e.name, engineCode: e.code, fuel: e.fuel, displacementCc: e.cc, powerHp: e.hp, yearFrom: e.from, yearTo: e.to },
          });
        }
        engineTags.push({ id: engine.id, tags: [...e.tags, vm.chassis] });
      }
    }
  }

  // ── Products (DEMO) ──
  for (const [i, p] of DEMO_PRODUCTS.entries()) {
    const slug = slugify(`${p.name.fr} ${p.brand} ${p.mpn}`);
    const exists = await db.product.findUnique({ where: { slug } });
    if (exists) continue;
    const refs: Prisma.ProductReferenceCreateWithoutProductInput[] = [
      { type: "INTERNAL", value: `PA24-${String(10000 + i)}`, normalized: normalizeRef(`PA24-${10000 + i}`) },
      { type: "MANUFACTURER", value: p.mpn, normalized: normalizeRef(p.mpn) },
      ...p.oem.map((o) => ({ type: "OEM" as const, value: o, normalized: normalizeRef(o) })),
      ...(p.ean ? [{ type: "EAN" as const, value: p.ean, normalized: normalizeRef(p.ean) }] : []),
    ];
    const promo = ["pads-renb", "oil-5w30", "batt-60", "wiper-600", "clutch-ren"].includes(p.key);
    const product = await db.product.create({
      data: {
        slug,
        nameFr: p.name.fr,
        nameEn: p.name.en,
        nameAr: p.name.ar,
        descriptionFr: `${p.name.fr} ${p.brand}, référence ${p.mpn}. Pièce de qualité équivalente à l'origine. Vérifiez la compatibilité avec votre véhicule ou la référence OEM de votre pièce d'origine.`,
        descriptionEn: `${p.name.en} by ${p.brand}, reference ${p.mpn}. OE-equivalent quality part. Check compatibility with your vehicle or the OEM reference of your original part.`,
        descriptionAr: `${p.name.ar} من ${p.brand}، المرجع ${p.mpn}. قطعة بجودة مماثلة للأصل. تحقّق من التوافق مع سيارتك أو من مرجع OEM لقطعتك الأصلية.`,
        partBrandId: brandIds.get(p.brand),
        categoryId: catIds.get(p.cat),
        condition: p.condition ?? "NEW",
        specs: (p.specs ?? []).map(([key, value]) => ({ key, value })),
        status: "ACTIVE",
        isDemo: true,
        isFeatured: !!p.featured,
        salesCount: Math.round(seeded(`sales:${p.key}`) * 120),
        promoPrice: promo ? D(Math.round(p.cost * 1.18)) : null,
        promoEndsAt: promo ? new Date(Date.now() + 30 * 864e5) : null,
        createdAt: new Date(Date.now() - Math.round(seeded(`age:${p.key}`) * 60) * 864e5),
        references: { create: refs },
      },
    });
    // Compatibility: demo "manufacturer data" (verified). A few links are only supplier-declared
    // (unverified) to show that those are NOT presented to customers as compatible.
    const unverified = ["mirror-renb0", "headlight-pf1", "wiper-600"].includes(p.key);
    const engines = engineTags.filter((e) => p.tags.some((t) => e.tags.includes(t)));
    if (engines.length) {
      await db.productCompatibility.createMany({
        data: engines.map((e) => ({
          productId: product.id,
          engineId: e.id,
          source: unverified ? "SUPPLIER_DATA" : "OEM_DATA",
          verified: !unverified,
        })),
        skipDuplicates: true,
      });
    }
  }

  // ── Pricing rules ──
  if ((await db.pricingRule.count()) === 0) {
    await db.pricingRule.createMany({
      data: [
        { name: "Marge globale", scope: "GLOBAL", markupPercent: new Prisma.Decimal(25), fixedMarkup: D(0), minProfitAmount: D(4), roundTo: D(0.5) },
        { name: "Freinage", scope: "CATEGORY", categoryId: catIds.get("freinage"), markupPercent: new Prisma.Decimal(30), fixedMarkup: D(2), roundTo: D(0.5) },
        { name: "Pneus", scope: "CATEGORY", categoryId: catIds.get("roues-pneus"), markupPercent: new Prisma.Decimal(14), fixedMarkup: D(5), roundTo: D(1) },
        { name: "Huiles", scope: "CATEGORY", categoryId: catIds.get("huile-moteur"), markupPercent: new Prisma.Decimal(18), fixedMarkup: D(0), roundTo: D(0.5) },
        { name: "Brembo premium", scope: "BRAND", partBrandId: brandIds.get("Brembo"), markupPercent: new Prisma.Decimal(22), fixedMarkup: D(0), minMarginPercent: new Prisma.Decimal(15), roundTo: D(0.5) },
      ],
    });
  }

  // ── Delivery & payment methods ──
  const deliveries = [
    { code: "STANDARD", nameFr: "Livraison standard (toute la Tunisie)", nameAr: "توصيل عادي (كامل تراب الجمهورية)", nameEn: "Standard delivery (all Tunisia)", price: D(8), freeAbove: D(300), extraDaysMin: 1, extraDaysMax: 2, sortOrder: 0 },
    { code: "EXPRESS", nameFr: "Express Grand Tunis", nameAr: "توصيل سريع تونس الكبرى", nameEn: "Express Greater Tunis", price: D(15), freeAbove: null, extraDaysMin: 0, extraDaysMax: 1, sortOrder: 1 },
    { code: "PICKUP", nameFr: "Retrait en point relais PieceAuto24", nameAr: "الاستلام من نقطة PieceAuto24", nameEn: "PieceAuto24 pickup point", price: D(0), freeAbove: null, extraDaysMin: 0, extraDaysMax: 1, sortOrder: 2 },
  ];
  for (const d of deliveries) await db.deliveryMethod.upsert({ where: { code: d.code }, create: d, update: {} });
  const payments = [
    { code: "COD", nameFr: "Paiement à la livraison", nameAr: "الدفع عند الاستلام", nameEn: "Cash on delivery", instructionsFr: "Payez en espèces au livreur à la réception.", instructionsAr: "ادفع نقدًا لعون التوصيل عند الاستلام.", instructionsEn: "Pay the courier in cash on delivery.", isActive: true, sortOrder: 0 },
    { code: "BANK_TRANSFER", nameFr: "Virement bancaire", nameAr: "تحويل بنكي", nameEn: "Bank transfer", instructionsFr: "Les coordonnées bancaires vous seront communiquées après vérification de la commande.", instructionsAr: "سيتم إرسال المعطيات البنكية بعد التحقق من الطلب.", instructionsEn: "Bank details will be sent after the order is verified.", isActive: false, sortOrder: 1 },
    { code: "PAY_IN_STORE", nameFr: "Paiement au retrait", nameAr: "الدفع عند الاستلام من النقطة", nameEn: "Pay at pickup", instructionsFr: "Réglez au point relais lors du retrait.", instructionsAr: "ادفع في نقطة الاستلام.", instructionsEn: "Pay at the pickup point.", isActive: false, sortOrder: 2 },
  ];
  for (const p of payments) await db.paymentMethod.upsert({ where: { code: p.code }, create: p, update: {} });

  // ── Settings ──
  await db.setting.upsert({ where: { key: "demoMode" }, create: { key: "demoMode", value: true }, update: {} });

  // ── Users ──
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "admin@pieceauto24.tn";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "Admin@PA24-demo";
  await db.user.upsert({
    where: { email: adminEmail },
    create: { email: adminEmail, passwordHash: await bcrypt.hash(adminPassword, 12), firstName: "Admin", lastName: "PieceAuto24", role: "ADMIN" },
    update: {},
  });
  await db.user.upsert({
    where: { email: "client@demo.tn" },
    update: {},
    create: {
      email: "client@demo.tn",
      passwordHash: await bcrypt.hash("Client-demo-24", 12),
      firstName: "Sami",
      lastName: "Ben Ali",
      phone: "+216 22 000 000",
      addresses: { create: { label: "Maison", fullName: "Sami Ben Ali", phone: "+216 22 000 000", line1: "12 rue de Marseille", city: "Tunis", governorate: "Tunis", postalCode: "1000", isDefault: true } },
    },
  });

  // ── Demo suppliers (DEMO connector: fictional data, no network) ──
  const demoSuppliers = [
    { code: "DEMO-ALPHA", name: "Démo Fournisseur Alpha", profile: "alpha", reliability: 92, days: 2, freq: 60 },
    { code: "DEMO-BETA", name: "Démo Fournisseur Beta", profile: "beta", reliability: 74, days: 4, freq: 240 },
    { code: "DEMO-GAMMA", name: "Démo Fournisseur Gamma", profile: "gamma", reliability: 85, days: 1, freq: 120 },
  ];
  for (const s of demoSuppliers) {
    await db.supplier.upsert({
      where: { code: s.code },
      create: {
        code: s.code,
        name: s.name,
        isDemo: true,
        reliabilityScore: s.reliability,
        defaultDeliveryDays: s.days,
        syncFrequencyMinutes: s.freq,
        contactName: "Contact démo",
        contactEmail: `${s.profile}@demo.invalid`,
        notes: "Fournisseur de DÉMONSTRATION — données fictives générées localement.",
        connector: { create: { type: "DEMO", config: { demoProfile: s.profile } } },
      },
      update: {},
    });
  }
  // Template for a real integration: not configured, paused, no credentials.
  await db.supplier.upsert({
    where: { code: "EXAMPLE-API" },
    create: {
      code: "EXAMPLE-API",
      name: "Exemple — API fournisseur (à configurer)",
      isDemo: true,
      status: "PAUSED",
      syncFrequencyMinutes: 360,
      notes: "Modèle de configuration REST. Renseignez l'URL de l'API officielle, les identifiants fournis par le fournisseur et la correspondance des champs, puis testez la connexion.",
      connector: {
        create: {
          type: "REST_API",
          endpointUrl: null,
          config: {
            auth: "bearer",
            catalogPath: "/v1/products",
            itemsPath: "data",
            pageParam: "page",
            pageSizeParam: "per_page",
            pageSize: 200,
            mapping: { sku: "sku", name: "title", price: "net_price", stock: "quantity", brand: "brand", manufacturerRef: "mpn", oem: "oem_numbers", ean: "ean", deliveryDays: "lead_time_days" },
          },
        },
      },
    },
    update: {},
  });

  console.log("Seed base data done. Running demo supplier synchronisation…");
}

async function seedOrders() {
  if ((await db.order.count()) > 0) return;
  const customer = await db.user.findUniqueOrThrow({ where: { email: "client@demo.tn" } });
  const delivery = await db.deliveryMethod.findUniqueOrThrow({ where: { code: "STANDARD" } });
  const cod = await db.paymentMethod.findUniqueOrThrow({ where: { code: "COD" } });
  const products = await db.product.findMany({
    where: { status: "ACTIVE", sellingPrice: { not: null }, referenceOfferId: { not: null } },
    take: 12,
    orderBy: { salesCount: "desc" },
  });
  const statuses: OrderStatus[] = ["DELIVERED", "DELIVERED", "SHIPPED", "ORDERED_FROM_SUPPLIER", "CONFIRMED", "PENDING", "PENDING", "CANCELLED"];
  for (const [i, status] of statuses.entries()) {
    const picks = [products[i % products.length], products[(i + 3) % products.length]].filter(Boolean);
    const items = [];
    let subtotal = 0;
    for (const [k, p] of picks.entries()) {
      const offer = await db.supplierOffer.findUnique({ where: { id: p.referenceOfferId! } });
      const qty = k === 0 ? 1 : 2;
      const price = Number(p.sellingPrice);
      subtotal += price * qty;
      const sourced = status !== "PENDING";
      items.push({
        productId: p.id,
        productName: p.nameFr,
        quantity: qty,
        unitPrice: D(price),
        supplierId: sourced ? offer?.supplierId : null,
        offerId: sourced ? offer?.id : null,
        unitCost: sourced && offer ? offer.purchasePrice : null,
        supplierSelection: sourced ? "AUTO" : null,
        verificationStatus: sourced && status !== "CANCELLED" ? ("CONFIRMED" as const) : ("UNVERIFIED" as const),
      });
    }
    const fee = subtotal >= 300 ? 0 : 8;
    const createdAt = new Date(Date.now() - (statuses.length - i) * 3 * 864e5);
    await db.order.create({
      data: {
        number: `PA24-${createdAt.getFullYear()}-${String(1001 + i)}`,
        userId: customer.id,
        status,
        customerName: "Sami Ben Ali",
        customerEmail: customer.email,
        customerPhone: "+216 22 000 000",
        shipFullName: "Sami Ben Ali",
        shipPhone: "+216 22 000 000",
        shipLine1: "12 rue de Marseille",
        shipCity: "Tunis",
        shipGovernorate: "Tunis",
        shipPostalCode: "1000",
        deliveryMethodId: delivery.id,
        paymentMethodId: cod.id,
        subtotal: D(subtotal),
        deliveryFee: D(fee),
        total: D(subtotal + fee),
        cancelReason: status === "CANCELLED" ? "Demande du client" : null,
        createdAt,
        items: { create: items },
        payments: { create: { methodCode: "COD", amount: D(subtotal + fee), status: status === "DELIVERED" ? "PAID" : "PENDING" } },
        history: { create: [{ status: "PENDING", createdAt }, ...(status !== "PENDING" ? [{ status, createdAt: new Date(createdAt.getTime() + 864e5) }] : [])] },
      },
    });
  }
}

main()
  .then(async () => {
    // Use the real sync pipeline (matching → offers → pricing) for demo suppliers.
    const { runSupplierSync } = await import("../src/lib/suppliers/sync");
    const suppliers = await db.supplier.findMany({ where: { connector: { type: "DEMO" } } });
    for (const s of suppliers) {
      const r = await runSupplierSync(s.id, { trigger: "MANUAL" });
      console.log(`  ${s.name}: ${r.status} received=${r.received} imported=${r.imported} new=${r.newProducts}`);
    }
    await seedOrders();
    console.log("Done.");
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
