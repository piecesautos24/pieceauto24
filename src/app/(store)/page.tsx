import Link from "next/link";
import { Suspense } from "react";
import { BadgeCheck, Layers, ShieldCheck, Wallet, ArrowRight } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { db } from "@/lib/db";
import { getCategoryTree, getSelectedVehicle, homeSections } from "@/lib/catalog/queries";
import { Container, SectionTitle } from "@/components/ui/misc";
import { VehicleSelector } from "@/components/vehicle/vehicle-selector";
import { SearchBar } from "@/components/layout/search-bar";
import { ProductGrid } from "@/components/product/product-card";
import { CategoryIcon } from "@/components/brand/category-icon";
import { fmt } from "@/lib/i18n/config";

export default async function HomePage() {
  const { d, locale } = await getI18n();
  const vehicle = await getSelectedVehicle();
  const [cats, brands, sections] = await Promise.all([
    getCategoryTree(locale),
    db.vehicleBrand.findMany({ where: { isPopular: true }, orderBy: { sortOrder: "asc" }, take: 12, select: { name: true, slug: true } }),
    homeSections(locale, vehicle?.engineId ?? null),
  ]);

  const why = [
    { icon: Layers, title: d.home.why1Title, text: d.home.why1Text },
    { icon: BadgeCheck, title: d.home.why2Title, text: d.home.why2Text },
    { icon: ShieldCheck, title: d.home.why3Title, text: d.home.why3Text },
    { icon: Wallet, title: d.home.why4Title, text: d.home.why4Text },
  ];

  return (
    <>
      {/* Hero / main search */}
      <section className="relative overflow-hidden border-b border-border bg-subtle">
        <div aria-hidden className="pointer-events-none absolute -end-24 -top-24 h-80 w-80 rotate-12 rounded-[3rem] border-[28px] border-brand/10" />
        <Container className="relative py-10 sm:py-14">
          <h1 className="max-w-3xl font-display text-3xl font-black leading-[1.1] tracking-tight sm:text-5xl">{d.home.heroTitle}</h1>
          <p className="mt-3 max-w-2xl text-base text-muted sm:text-lg">{d.home.heroSubtitle}</p>

          <div className="mt-8 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-wide">
              <span className="h-4 w-1 rounded bg-brand" />
              {d.home.searchByVehicle}
            </h2>
            {vehicle && (
              <p className="mb-4 text-sm">
                {d.vehicleSelector.selected}:{" "}
                <Link href={`/vehicle/${vehicle.engineId}`} className="font-semibold text-brand hover:underline">{vehicle.label}</Link>
              </p>
            )}
            <VehicleSelector />
            <div className="my-5 flex items-center gap-3 text-xs font-semibold uppercase text-muted">
              <span className="h-px flex-1 bg-border" />
              {d.common.or} {d.home.searchByReference}
              <span className="h-px flex-1 bg-border" />
            </div>
            <Suspense><SearchBar size="lg" /></Suspense>
            <p className="mt-2 text-xs text-muted">{d.home.referenceHint}</p>
          </div>
        </Container>
      </section>

      {/* Popular brands */}
      <Container className="mt-12">
        <SectionTitle>{d.home.popularBrands}</SectionTitle>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {brands.map((b) => (
            <Link key={b.slug} href={`/brands/${b.slug}`} className="flex h-16 items-center justify-center rounded-lg border border-border bg-card px-2 text-center text-sm font-bold tracking-tight hover:border-brand hover:text-brand sm:text-base">
              {b.name}
            </Link>
          ))}
        </div>
        <Link href="/brands" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
          {d.vehicles.allBrands} <ArrowRight className="rtl-flip h-4 w-4" />
        </Link>
      </Container>

      {/* Categories */}
      <Container className="mt-12">
        <SectionTitle action={<Link href="/categories" className="text-sm font-semibold text-brand hover:underline">{d.common.viewAll}</Link>}>{d.home.browseCategories}</SectionTitle>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {cats.map((c) => (
            <Link key={c.slug} href={`/c/${c.slug}`} className="group flex flex-col gap-3 rounded-lg border border-border bg-card p-4 hover:border-brand">
              <span className="flex h-11 w-11 items-center justify-center rounded-md bg-brand-soft text-brand group-hover:bg-brand group-hover:text-white">
                <CategoryIcon icon={c.icon} />
              </span>
              <span className="text-sm font-bold leading-tight">{c.name}</span>
              <span className="text-xs text-muted">{fmt(d.catalog.subcategories + " : {n}", { n: c.children.length })}</span>
            </Link>
          ))}
        </div>
      </Container>

      {sections.specialOffers.length > 0 && (
        <Container className="mt-12">
          <SectionTitle>{d.home.specialOffers}</SectionTitle>
          <ProductGrid items={sections.specialOffers.slice(0, 4)} />
        </Container>
      )}

      <Container className="mt-12">
        <SectionTitle action={<Link href="/search?sort=relevance" className="text-sm font-semibold text-brand hover:underline">{d.common.viewAll}</Link>}>{d.home.bestSellers}</SectionTitle>
        {sections.bestSellers.length ? <ProductGrid items={sections.bestSellers} /> : <p className="text-sm text-muted">{d.home.emptySection}</p>}
      </Container>

      <Container className="mt-12">
        <SectionTitle>{d.home.recentlyAdded}</SectionTitle>
        {sections.recentlyAdded.length ? <ProductGrid items={sections.recentlyAdded.slice(0, 4)} /> : <p className="text-sm text-muted">{d.home.emptySection}</p>}
      </Container>

      {/* Why */}
      <section className="mt-16 border-y border-border bg-subtle py-12">
        <Container>
          <SectionTitle>{d.home.whyTitle}</SectionTitle>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {why.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-lg border border-border bg-card p-5">
                <Icon className="h-7 w-7 text-brand" strokeWidth={1.75} />
                <h3 className="mt-3 font-bold">{title}</h3>
                <p className="mt-1 text-sm text-muted">{text}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}
