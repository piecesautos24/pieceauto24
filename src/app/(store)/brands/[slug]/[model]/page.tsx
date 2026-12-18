import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getI18n } from "@/lib/i18n/server";
import { fmt } from "@/lib/i18n/config";
import { db } from "@/lib/db";
import { Container, Badge } from "@/components/ui/misc";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { SelectEngineButton } from "@/components/vehicle/select-engine-button";

type Props = { params: Promise<{ slug: string; model: string }> };

async function load(slug: string, model: string) {
  const brand = await db.vehicleBrand.findUnique({ where: { slug } });
  if (!brand) return null;
  const m = await db.vehicleModel.findUnique({ where: { brandId_slug: { brandId: brand.id, slug: model } }, include: { engines: { orderBy: [{ fuel: "asc" }, { powerHp: "asc" }] } } });
  return m ? { brand, model: m } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await params;
  const r = await load(p.slug, p.model);
  return { title: r ? `${r.brand.name} ${r.model.name}` : undefined };
}

export default async function ModelPage({ params }: Props) {
  const p = await params;
  const { d } = await getI18n();
  const r = await load(p.slug, p.model);
  if (!r) notFound();
  const { brand, model } = r;
  const fuel = d.vehicleSelector.fuel as Record<string, string>;
  return (
    <Container className="py-8">
      <Breadcrumb items={[{ label: d.common.home, href: "/" }, { label: brand.name, href: `/brands/${brand.slug}` }, { label: model.name }]} />
      <h1 className="mb-6 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{fmt(d.vehicles.chooseEngineOf, { model: `${brand.name} ${model.name}` })}</h1>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {model.engines.map((e) => (
          <SelectEngineButton key={e.id} engineId={e.id}>
            <p className="font-bold">{e.name} {e.powerHp ? `· ${e.powerHp} ${d.vehicleSelector.hp}` : ""}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted">
              <Badge>{fuel[e.fuel]}</Badge>
              <span className="tabular">{e.yearFrom} – {e.yearTo ?? d.vehicles.present}</span>
              {e.engineCode && <span>{d.vehicles.engineCode}: <span className="font-mono">{e.engineCode}</span></span>}
            </div>
          </SelectEngineButton>
        ))}
      </div>
    </Container>
  );
}
