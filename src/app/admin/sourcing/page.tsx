import Link from "next/link";
import { Search } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { fmt } from "@/lib/i18n/config";
import { db } from "@/lib/db";
import { normalizeRef } from "@/lib/refs";
import { rankedOffersForProduct } from "@/lib/sourcing/service";
import { Badge, Card, EmptyState } from "@/components/ui/misc";
import { Input } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/admin/page-header";
import { OffersTable } from "@/components/admin/offers-table";

export default async function SourcingPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const { d, locale } = await getI18n();
  const s = d.admin.sourcing;
  const q = (await searchParams).q?.trim().slice(0, 100) ?? "";
  const norm = normalizeRef(q);
  const products = q
    ? await db.product.findMany({
        where: {
          OR: [
            { nameFr: { contains: q, mode: "insensitive" } },
            { nameEn: { contains: q, mode: "insensitive" } },
            ...(norm.length >= 3 ? [{ references: { some: { normalized: { contains: norm } } } }, { offers: { some: { supplierSku: { contains: q, mode: "insensitive" as const } } } }] : []),
          ],
        },
        take: 15,
        orderBy: { salesCount: "desc" },
        include: { partBrand: true, references: { where: { type: { in: ["OEM", "MANUFACTURER"] } } } },
      })
    : [];
  const results = await Promise.all(products.map(async (p) => ({ p, r: await rankedOffersForProduct(p.id) })));

  return (
    <>
      <PageHeader title={s.title} subtitle={s.hint} />
      <form className="mb-6 flex max-w-2xl gap-2">
        <Input name="q" defaultValue={q} placeholder={d.common.searchPlaceholder} className="h-11" autoFocus />
        <Button className="h-11"><Search className="h-4 w-4" />{d.common.search}</Button>
      </form>
      {q && !results.length && <EmptyState title={d.catalog.noResults} />}
      <div className="space-y-5">
        {results.map(({ p, r }) => (
          <Card key={p.id}>
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border px-4 py-3">
              <div>
                <Link href={`/admin/products/${p.id}`} className="font-bold hover:text-brand">{p.nameFr}</Link>
                {p.partBrand && <span className="ms-2 text-sm text-muted">{p.partBrand.name}</span>}
                {p.status !== "ACTIVE" && <Badge tone="warning" className="ms-2">{d.admin.products.statusLabel[p.status]}</Badge>}
                <p className="font-mono text-xs text-muted">{p.references.map((x) => `${x.type}: ${x.value}`).join(" · ")}</p>
              </div>
              <span className="text-sm text-muted">{fmt(s.offersCount, { count: r.offers.length })}</span>
            </div>
            <OffersTable d={d} locale={locale} offers={r.offers} sellingPrice={r.sellingPrice} />
          </Card>
        ))}
      </div>
    </>
  );
}
