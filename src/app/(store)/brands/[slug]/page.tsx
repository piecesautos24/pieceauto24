import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getI18n } from "@/lib/i18n/server";
import { fmt } from "@/lib/i18n/config";
import { db } from "@/lib/db";
import { Container } from "@/components/ui/misc";
import { Breadcrumb } from "@/components/ui/breadcrumb";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const b = await db.vehicleBrand.findUnique({ where: { slug: (await params).slug } });
  return { title: b?.name };
}

export default async function BrandPage({ params }: Props) {
  const { slug } = await params;
  const { d } = await getI18n();
  const brand = await db.vehicleBrand.findUnique({ where: { slug }, include: { models: { orderBy: [{ series: "asc" }, { yearFrom: "asc" }] } } });
  if (!brand) notFound();
  const groups = new Map<string, typeof brand.models>();
  brand.models.forEach((m) => groups.set(m.series ?? brand.name, [...(groups.get(m.series ?? brand.name) ?? []), m]));
  return (
    <Container className="py-8">
      <Breadcrumb items={[{ label: d.common.home, href: "/" }, { label: d.vehicles.allBrands, href: "/brands" }, { label: brand.name }]} />
      <h1 className="mb-6 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{fmt(d.vehicles.chooseModelOf, { brand: brand.name })}</h1>
      {brand.models.length === 0 && <p className="text-muted">{d.vehicleSelector.noModels}</p>}
      <div className="space-y-8">
        {[...groups.entries()].map(([series, models]) => (
          <section key={series}>
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-muted">{series}</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {models.map((m) => (
                <Link key={m.id} href={`/brands/${brand.slug}/${m.slug}`} className="rounded-lg border border-border bg-card p-4 hover:border-brand">
                  <p className="font-bold">{m.name}</p>
                  <p className="text-sm text-muted tabular">{m.yearFrom} – {m.yearTo ?? d.vehicles.present}</p>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </Container>
  );
}
