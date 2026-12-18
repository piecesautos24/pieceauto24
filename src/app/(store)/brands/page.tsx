import Link from "next/link";
import type { Metadata } from "next";
import { getI18n } from "@/lib/i18n/server";
import { db } from "@/lib/db";
import { Container } from "@/components/ui/misc";
import { Breadcrumb } from "@/components/ui/breadcrumb";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.vehicles.allBrands };
}

export default async function BrandsPage() {
  const { d } = await getI18n();
  const brands = await db.vehicleBrand.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { models: true } } } });
  return (
    <Container className="py-8">
      <Breadcrumb items={[{ label: d.common.home, href: "/" }, { label: d.vehicles.allBrands }]} />
      <h1 className="mb-6 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{d.vehicles.allBrands}</h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {brands.map((b) => (
          <Link key={b.id} href={`/brands/${b.slug}`} className="rounded-lg border border-border bg-card p-4 hover:border-brand">
            <p className="font-bold">{b.name}</p>
            <p className="text-xs text-muted">{b._count.models} {d.admin.catalog.models.toLowerCase()}</p>
          </Link>
        ))}
      </div>
    </Container>
  );
}
