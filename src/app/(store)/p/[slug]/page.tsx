import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BadgeCheck, AlertTriangle, ShieldCheck } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { fmt, localized } from "@/lib/i18n/config";
import { getProductPage, getSelectedVehicle } from "@/lib/catalog/queries";
import { Container, Badge, SectionTitle } from "@/components/ui/misc";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Gallery } from "@/components/product/gallery";
import { Price } from "@/components/product/price";
import { AvailabilityLabel, DeliveryEstimate } from "@/components/product/availability";
import { AddToCartButton } from "@/components/product/add-to-cart";
import { ProductGrid } from "@/components/product/product-card";
import { db } from "@/lib/db";
import { refreshLiveStock } from "@/lib/suppliers/live-stock";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await getI18n();
  const p = await getProductPage((await params).slug, locale, null);
  if (!p) return {};
  return { title: `${p.card.name} ${p.card.brand ?? ""} ${p.card.mpn ?? ""}`.trim(), description: p.description.slice(0, 160) };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const { d, locale } = await getI18n();
  const vehicle = await getSelectedVehicle();
  const found = await db.product.findFirst({ where: { slug, status: "ACTIVE" }, select: { id: true } });
  if (found) await refreshLiveStock([found.id]); // live stock from the supplier (STF) before showing the page
  const p = await getProductPage(slug, locale, vehicle?.engineId ?? null);
  if (!p) notFound();
  const { card } = p;
  const fuel = d.vehicleSelector.fuel as Record<string, string>;
  const refLabel: Record<string, string> = { OEM: d.product.oemRef, MANUFACTURER: d.product.mpn, INTERNAL: d.product.productCode };
  const parent = p.category?.parent;

  // Group compatibilities by brand + model
  const byModel = new Map<string, typeof p.compatibilities>();
  p.compatibilities.forEach((e) => {
    const k = `${e.model.brand.name} ${e.model.name}`;
    byModel.set(k, [...(byModel.get(k) ?? []), e]);
  });

  return (
    <Container className="py-8">
      <Breadcrumb items={[
        { label: d.common.home, href: "/" },
        ...(parent ? [{ label: localized(parent, "name", locale), href: `/c/${parent.slug}` }] : []),
        ...(p.category ? [{ label: localized(p.category, "name", locale), href: `/c/${p.category.slug}` }] : []),
        { label: card.name },
      ]} />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <Gallery images={p.images} alt={card.name} icon={card.icon} />
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {card.brand && <span className="text-sm font-bold uppercase tracking-wide text-muted">{card.brand}</span>}
            {card.onPromo && <Badge tone="brand">{d.product.promo}</Badge>}
            {card.condition !== "NEW" && <Badge>{d.catalog[`condition_${card.condition}`]}</Badge>}
          </div>
          <h1 className="mt-1 font-display text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">{card.name}</h1>
          <dl className="mt-3 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
            {p.references.map((r) => (
              <div key={`${r.type}${r.value}`} className="flex gap-2">
                <dt className="text-muted">{refLabel[r.type] ?? r.type}:</dt>
                <dd className="font-mono font-medium" dir="ltr">{r.value}</dd>
              </div>
            ))}
          </dl>

          {vehicle && (
            card.compatible === true ? (
              <p className="mt-4 flex items-center gap-2 rounded-md border border-success/30 bg-success-soft px-3 py-2 text-sm font-semibold text-success"><BadgeCheck className="h-5 w-5" />{fmt(d.product.compatibleYes, { vehicle: vehicle.label })}</p>
            ) : card.compatible === false ? (
              <p className="mt-4 flex items-center gap-2 rounded-md border border-warning/30 bg-warning-soft px-3 py-2 text-sm font-semibold text-warning"><AlertTriangle className="h-5 w-5" />{fmt(d.product.compatibleUnknown, { vehicle: vehicle.label })}</p>
            ) : null
          )}

          <div className="mt-6 rounded-lg border border-border bg-card p-5">
            <Price price={card.price} regularPrice={card.regularPrice} size="lg" />
            <p className="text-xs text-muted">{d.product.priceTtc}</p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
              <AvailabilityLabel value={card.availability} />
              {card.availability !== "OUT_OF_STOCK" && <DeliveryEstimate min={card.deliveryDaysMin} max={card.deliveryDaysMax} />}
            </div>
            <AddToCartButton productId={card.id} disabled={card.availability === "OUT_OF_STOCK" || card.price === null} withQuantity size="lg" className="mt-5" />
            <p className="mt-4 flex items-start gap-2 text-xs text-muted"><ShieldCheck className="h-4 w-4 shrink-0 text-brand" />{d.product.verifiedNote}</p>
          </div>

          {p.description && (
            <section className="mt-8">
              <h2 className="mb-2 text-lg font-bold">{d.product.description}</h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-muted">{p.description}</p>
            </section>
          )}
          {p.specs.length > 0 && (
            <section className="mt-8">
              <h2 className="mb-2 text-lg font-bold">{d.product.specifications}</h2>
              <table className="w-full overflow-hidden rounded-lg border border-border text-sm">
                <tbody>
                  {p.specs.map((s, i) => (
                    <tr key={i} className="border-b border-border last:border-0 odd:bg-subtle">
                      <th className="w-1/2 px-3 py-2 text-start font-medium text-muted">{s.key}</th>
                      <td className="px-3 py-2 font-semibold">{s.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </div>
      </div>

      <section className="mt-12">
        <SectionTitle>{d.product.compatibility}</SectionTitle>
        {p.hasCompatibilityData ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[...byModel.entries()].map(([model, engines]) => (
              <div key={model} className="rounded-lg border border-border bg-card p-4">
                <p className="font-bold">{model}</p>
                <ul className="mt-2 space-y-1 text-sm text-muted">
                  {engines.map((e) => (
                    <li key={e.id} className={e.id === vehicle?.engineId ? "font-semibold text-success" : ""}>
                      {e.name} {e.powerHp ? `${e.powerHp} ${d.vehicleSelector.hp}` : ""} · {fuel[e.fuel]} · {e.yearFrom}–{e.yearTo ?? d.vehicles.present}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-lg border border-border bg-subtle p-4 text-sm text-muted">{d.product.compatibilityNone}</p>
        )}
      </section>

      {p.similar.length > 0 && (
        <section className="mt-12">
          <SectionTitle>{d.product.similar}</SectionTitle>
          <ProductGrid items={p.similar} />
        </section>
      )}
    </Container>
  );
}
