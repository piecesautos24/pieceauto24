import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Car } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { fmt } from "@/lib/i18n/config";
import { db } from "@/lib/db";
import { getCategoryTree, getEngineVehicle, getSelectedVehicle, visibleWhere } from "@/lib/catalog/queries";
import { Container } from "@/components/ui/misc";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { CategoryIcon } from "@/components/brand/category-icon";
import { SelectEngineButton } from "@/components/vehicle/select-engine-button";

type Props = { params: Promise<{ engineId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const v = await getEngineVehicle((await params).engineId);
  return { title: v?.label };
}

export default async function VehiclePage({ params }: Props) {
  const { engineId } = await params;
  const { d, locale } = await getI18n();
  const [vehicle, selected, tree] = await Promise.all([getEngineVehicle(engineId), getSelectedVehicle(), getCategoryTree(locale)]);
  if (!vehicle) notFound();

  // Count verified-compatible parts per leaf category
  const rows = await db.product.groupBy({
    by: ["categoryId"],
    where: { ...visibleWhere, compatibilities: { some: { engineId, verified: true } } },
    _count: true,
  });
  const counts = new Map(rows.map((r) => [r.categoryId, r._count]));
  const total = rows.reduce((s, r) => s + r._count, 0);
  const fuel = d.vehicleSelector.fuel as Record<string, string>;
  const isSelected = selected?.engineId === engineId;

  return (
    <Container className="py-8">
      <Breadcrumb items={[{ label: d.common.home, href: "/" }, { label: vehicle.brand, href: `/brands/${vehicle.brandSlug}` }, { label: vehicle.model, href: `/brands/${vehicle.brandSlug}/${vehicle.modelSlug}` }, { label: vehicle.engine }]} />
      <div className="mb-8 flex flex-wrap items-center gap-4 rounded-xl bg-[#111] p-5 text-white sm:p-6">
        <span className="flex h-14 w-14 items-center justify-center rounded-lg bg-brand"><Car className="h-7 w-7" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-wide text-white/60">{d.vehicleSelector.partsFor}</p>
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{vehicle.brand} {vehicle.model}</h1>
          <p className="text-sm text-white/75">
            {vehicle.engine} {vehicle.powerHp ? `· ${vehicle.powerHp} ${d.vehicleSelector.hp}` : ""} · {fuel[vehicle.fuel]} · {vehicle.yearFrom}–{vehicle.yearTo ?? d.vehicles.present}
          </p>
        </div>
        <p className="text-sm font-semibold text-brand">{fmt(d.vehicles.compatibleParts, { count: total })}</p>
      </div>
      {!isSelected && (
        <div className="mb-6 max-w-sm">
          <SelectEngineButton engineId={engineId}><span className="font-semibold">{d.common.selectVehicle}</span></SelectEngineButton>
        </div>
      )}
      <h2 className="mb-4 text-lg font-bold">{d.vehicles.categoriesFor}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tree.map((c) => {
          const subs = c.children.map((s) => ({ ...s, n: counts.get(s.id) ?? 0 }));
          const n = subs.reduce((s, x) => s + x.n, 0) + (counts.get(c.id) ?? 0);
          return (
            <section key={c.slug} className={`rounded-lg border border-border bg-card p-5 ${n === 0 ? "opacity-60" : ""}`}>
              <Link href={`/c/${c.slug}`} className="flex items-center gap-3 hover:text-brand">
                <span className="flex h-10 w-10 items-center justify-center rounded-md bg-brand-soft text-brand"><CategoryIcon icon={c.icon} className="h-5 w-5" /></span>
                <span className="flex-1 font-bold">{c.name}</span>
                <span className="rounded bg-subtle px-2 py-0.5 text-xs font-bold tabular">{n}</span>
              </Link>
              <ul className="mt-3 grid gap-1 text-sm">
                {subs.filter((s) => s.n > 0).map((s) => (
                  <li key={s.slug} className="flex justify-between">
                    <Link href={`/c/${s.slug}`} className="text-muted hover:text-brand">{s.name}</Link>
                    <span className="text-xs text-muted tabular">{s.n}</span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </Container>
  );
}
