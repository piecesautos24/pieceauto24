import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, RefreshCw, Trash2, BadgeCheck } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { db } from "@/lib/db";
import { formatPrice, num } from "@/lib/money";
import { priceOf } from "@/lib/catalog/queries";
import { rankedOffersForProduct } from "@/lib/sourcing/service";
import { computeSellingPrice } from "@/lib/pricing/engine";
import { ruleForProduct } from "@/lib/pricing/service";
import { addCompatibility, addReference, deleteCompatibility, deleteReference, recomputePrice, verifyCompatibility } from "@/app/admin/actions/products";
import { Badge, Card, CardHeader } from "@/components/ui/misc";
import { Input, Select } from "@/components/ui/form";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/admin/page-header";
import { OffersTable } from "@/components/admin/offers-table";
import { ProductForm, AttachOfferForm } from "@/components/admin/product-form";
import { ActionButton, ConfirmAction, SubmitButton } from "@/components/admin/ui";
import { Table, THead, Th, Td, Tr } from "@/components/admin/table";

const isoDate = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

export default async function AdminProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin();
  const { d, locale } = await getI18n();
  const t = d.admin.products;
  const p = await db.product.findUnique({
    where: { id },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
      references: { orderBy: { type: "asc" } },
      compatibilities: { include: { engine: { include: { model: { include: { brand: true } } } } }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!p) notFound();
  const [categories, brands, engines, ranked, rule] = await Promise.all([
    db.category.findMany({ orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }], include: { parent: true } }),
    db.partBrand.findMany({ orderBy: { name: "asc" } }),
    db.engine.findMany({ include: { model: { include: { brand: true } } }, orderBy: [{ model: { brand: { name: "asc" } } }, { model: { name: "asc" } }, { name: "asc" }] }),
    rankedOffersForProduct(id),
    ruleForProduct(p),
  ]);
  const current = priceOf(p);
  const ref = ranked.offers.find((o) => o.id === p.referenceOfferId);
  const simulated = ref ? computeSellingPrice(ref.purchasePrice, rule) : null;

  const pricingInfo = (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-md bg-subtle p-3 text-sm">
      <span>{t.computedPrice}: <b className="tabular">{formatPrice(p.sellingPrice ? num(p.sellingPrice) : null, locale)}</b></span>
      <span>{d.common.price}: <b className="tabular text-brand">{formatPrice(current.price, locale)}</b>{current.onPromo && <Badge tone="brand" className="ms-1">{d.product.promo}</Badge>}</span>
      <span>{t.appliedRule}: <b>{rule.name}</b> ({rule.markupPercent}% + {rule.fixedMarkup} DT)</span>
      {ref && simulated && <span>{d.admin.sourcing.purchasePrice}: <b className="tabular">{formatPrice(ref.purchasePrice, locale)}</b> ({ref.supplierName}) → {d.admin.sourcing.profit}: <b className="tabular text-success">{formatPrice((current.price ?? 0) - ref.purchasePrice, locale)}</b></span>}
      <ActionButton size="sm" variant="outline" action={recomputePrice.bind(null, id)}><RefreshCw className="h-3.5 w-3.5" />{t.recompute}</ActionButton>
    </div>
  );

  const fuel = d.vehicleSelector.fuel as Record<string, string>;

  return (
    <>
      <PageHeader
        title={<>{p.nameFr} {p.isDemo && <Badge tone="brand" className="align-middle">{d.admin.common.demo}</Badge>}</>}
        subtitle={<Badge tone={p.status === "ACTIVE" ? "success" : p.status === "PENDING_REVIEW" ? "warning" : "neutral"}>{t.statusLabel[p.status]}</Badge>}
        actions={p.status === "ACTIVE" && <ButtonLink variant="outline" href={`/p/${p.slug}`} target="_blank"><ExternalLink className="h-4 w-4" />{d.admin.nav.backToStore}</ButtonLink>}
      />
      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <ProductForm
          p={{
            // Explicit picks: only plain, serialisable fields cross into the client component.
            id: p.id, nameFr: p.nameFr, nameAr: p.nameAr, nameEn: p.nameEn,
            descriptionFr: p.descriptionFr, descriptionAr: p.descriptionAr, descriptionEn: p.descriptionEn,
            categoryId: p.categoryId, partBrandId: p.partBrandId, condition: p.condition, status: p.status, isFeatured: p.isFeatured,
            images: p.images.map((i) => i.url),
            specs: (Array.isArray(p.specs) ? p.specs : []) as { key: string; value: string }[],
            priceOverride: p.priceOverride ? String(num(p.priceOverride)) : "",
            promoPrice: p.promoPrice ? String(num(p.promoPrice)) : "",
            promoStartsAt: isoDate(p.promoStartsAt),
            promoEndsAt: isoDate(p.promoEndsAt),
          }}
          categories={categories.map((c) => ({ id: c.id, label: c.parent ? `${c.parent.nameFr} › ${c.nameFr}` : c.nameFr }))}
          brands={brands.map((b) => ({ id: b.id, label: b.name }))}
          pricingInfo={pricingInfo}
        />
        <div className="space-y-6">
          <Card>
            <CardHeader title={t.offers} subtitle={d.admin.internalOnly} />
            <OffersTable d={d} locale={locale} offers={ranked.offers} sellingPrice={ranked.sellingPrice} />
            <div className="border-t border-border p-4"><AttachOfferForm productId={id} /></div>
          </Card>
          <Card>
            <CardHeader title={t.references} />
            <ul className="divide-y divide-border text-sm">
              {p.references.map((r) => (
                <li key={r.id} className="flex items-center justify-between px-4 py-2">
                  <span><Badge>{t.refType[r.type]}</Badge> <span className="ms-2 font-mono">{r.value}</span>{r.brandLabel && <span className="text-muted"> ({r.brandLabel})</span>}</span>
                  <ConfirmAction size="sm" variant="ghost" action={deleteReference.bind(null, r.id)} aria-label={d.common.delete}><Trash2 className="h-4 w-4" /></ConfirmAction>
                </li>
              ))}
            </ul>
            <form action={addReference} className="flex flex-wrap gap-2 border-t border-border p-4">
              <input type="hidden" name="productId" value={id} />
              <Select name="type" className="w-36">{(["OEM", "MANUFACTURER", "EAN", "INTERNAL"] as const).map((x) => <option key={x} value={x}>{t.refType[x]}</option>)}</Select>
              <Input name="value" required placeholder={d.common.reference} className="w-48" dir="ltr" />
              <Input name="brandLabel" placeholder={d.common.brand} className="w-32" />
              <SubmitButton variant="outline">{t.addReference}</SubmitButton>
            </form>
          </Card>
          <Card>
            <CardHeader title={t.compatibility} subtitle={d.home.why2Text} />
            <Table>
              <THead><tr><Th>{d.common.vehicle}</Th><Th>Source</Th><Th>{d.admin.common.status}</Th><Th /></tr></THead>
              <tbody>
                {p.compatibilities.map((c) => (
                  <Tr key={c.id}>
                    <Td>{c.engine.model.brand.name} {c.engine.model.name} <span className="text-muted">{c.engine.name} {c.engine.powerHp} {d.vehicleSelector.hp} · {fuel[c.engine.fuel]}</span></Td>
                    <Td className="text-xs">{t.source[c.source]}</Td>
                    <Td>{c.verified ? <Badge tone="success">{t.verified}</Badge> : <Badge tone="warning">{t.unverified}</Badge>}</Td>
                    <Td className="whitespace-nowrap text-end">
                      {!c.verified && <ActionButton size="sm" variant="outline" action={verifyCompatibility.bind(null, c.id)}><BadgeCheck className="h-3.5 w-3.5" />{t.verify}</ActionButton>}
                      <ConfirmAction size="sm" variant="ghost" action={deleteCompatibility.bind(null, c.id)}><Trash2 className="h-4 w-4" /></ConfirmAction>
                    </Td>
                  </Tr>
                ))}
                {p.compatibilities.length === 0 && <Tr><Td colSpan={4} className="text-muted">{d.product.compatibilityNone}</Td></Tr>}
              </tbody>
            </Table>
            <form action={addCompatibility} className="flex flex-wrap gap-2 border-t border-border p-4">
              <input type="hidden" name="productId" value={id} />
              <Select name="engineId" required className="w-80">
                <option value="">{d.vehicleSelector.chooseEngine}</option>
                {engines.map((e) => <option key={e.id} value={e.id}>{e.model.brand.name} {e.model.name} — {e.name} {e.powerHp ?? ""} ({e.yearFrom}-{e.yearTo ?? ""})</option>)}
              </Select>
              <Select name="source" className="w-56">{(["MANUAL_VERIFIED", "OEM_DATA", "SUPPLIER_DATA"] as const).map((s) => <option key={s} value={s}>{t.source[s]}</option>)}</Select>
              <SubmitButton variant="outline">{t.addCompatibility}</SubmitButton>
            </form>
          </Card>
          <p className="text-xs text-muted">ID: <span className="font-mono">{p.id}</span> · <Link className="hover:underline" href="/admin/products">{t.title}</Link></p>
        </div>
      </div>
    </>
  );
}
