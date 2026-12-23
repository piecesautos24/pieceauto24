import Link from "next/link";
import { Plus } from "lucide-react";
import type { Prisma, ProductStatus } from "@prisma/client";
import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { db } from "@/lib/db";
import { normalizeRef } from "@/lib/refs";
import { formatPrice } from "@/lib/money";
import { priceOf } from "@/lib/catalog/queries";
import { refreshLiveStock } from "@/lib/suppliers/live-stock";
import { createProduct, setProductStatus } from "@/app/admin/actions/products";
import { Badge, Card } from "@/components/ui/misc";
import { Input, Select } from "@/components/ui/form";
import { Button, buttonClass } from "@/components/ui/button";
import { PageHeader } from "@/components/admin/page-header";
import { Table, THead, Th, Td, Tr } from "@/components/admin/table";
import { ActionButton, SubmitButton } from "@/components/admin/ui";

const PER_PAGE = 50;

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  await requireAdmin();
  const { d, locale } = await getI18n();
  const p = d.admin.products;
  const sp = await searchParams;
  const q = sp.q?.trim() ?? "";
  const status = ["ACTIVE", "HIDDEN", "PENDING_REVIEW"].includes(sp.status ?? "") ? (sp.status as ProductStatus) : undefined;
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.ProductWhereInput = {
    ...(status ? { status } : {}),
    ...(q ? { OR: [{ nameFr: { contains: q, mode: "insensitive" } }, { references: { some: { normalized: { contains: normalizeRef(q) || "§" } } } }, { partBrand: { name: { contains: q, mode: "insensitive" } } }] } : {}),
  };
  const load = () => Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where, orderBy: { updatedAt: "desc" }, skip: (page - 1) * PER_PAGE, take: PER_PAGE,
      include: { partBrand: true, category: true, references: { where: { type: "MANUFACTURER" }, take: 1 }, _count: { select: { offers: { where: { isAvailable: true } } } } },
    }),
    db.product.groupBy({ by: ["status"], _count: true }),
  ]);
  let [total, products, counts] = await load();
  // Searching a reference: products without an STF offer yet (e.g. made by hand) get their price and stock from STF.
  if (q && products.length && (await refreshLiveStock(products.slice(0, 3).map((x) => x.id)))) [total, products, counts] = await load();
  const c = Object.fromEntries(counts.map((x) => [x.status, x._count]));
  const qs = (o: Record<string, string | undefined>) => "?" + new URLSearchParams(Object.entries({ q, status, ...o }).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <>
      <PageHeader title={p.title} />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <form className="flex flex-wrap gap-2">
          <Input name="q" defaultValue={q} placeholder={d.common.searchPlaceholder} className="w-72" />
          <Select name="status" defaultValue={status ?? ""} className="w-48">
            <option value="">{d.admin.common.all}</option>
            {(["ACTIVE", "HIDDEN", "PENDING_REVIEW"] as const).map((s) => <option key={s} value={s}>{p.statusLabel[s]} ({c[s] ?? 0})</option>)}
          </Select>
          <Button variant="dark">{d.common.search}</Button>
        </form>
        <details className="ms-auto">
          <summary className={buttonClass("primary", "md", "cursor-pointer list-none")}><Plus className="h-4 w-4" />{p.new}</summary>
          <form action={createProduct} className="mt-2 flex flex-wrap gap-2 rounded-md border border-border bg-card p-3">
            <Input name="nameFr" required placeholder={p.nameFr} className="w-60" />
            <Input name="mpn" placeholder={d.product.mpn} className="w-44" />
            <SubmitButton>{d.common.add}</SubmitButton>
          </form>
        </details>
      </div>
      <Card>
        <Table>
          <THead><tr><Th>{d.admin.common.name}</Th><Th>{p.category}</Th><Th>{p.pricing}</Th><Th>{d.availability.IN_STOCK}</Th><Th>{d.admin.suppliers.offers}</Th><Th>{p.status}</Th><Th /></tr></THead>
          <tbody>
            {products.map((x) => {
              const pr = priceOf(x).price;
              return (
                <Tr key={x.id}>
                  <Td>
                    <Link href={`/admin/products/${x.id}`} className="font-semibold hover:text-brand">{x.nameFr}</Link> {x.isDemo && <Badge tone="brand">{d.admin.common.demo}</Badge>}
                    <p className="text-xs text-muted">{x.partBrand?.name} <span className="font-mono">{x.references[0]?.value}</span></p>
                  </Td>
                  <Td className="text-xs">{x.category?.nameFr ?? "—"}</Td>
                  <Td className="tabular whitespace-nowrap">{pr !== null ? formatPrice(pr, locale) : <Badge tone="warning">{p.noPrice}</Badge>}{x.priceOverride && <Badge className="ms-1">manuel</Badge>}</Td>
                  <Td className="text-xs">{d.availability[x.availability]}</Td>
                  <Td className="tabular">{x._count.offers}</Td>
                  <Td><Badge tone={x.status === "ACTIVE" ? "success" : x.status === "PENDING_REVIEW" ? "warning" : "neutral"}>{p.statusLabel[x.status]}</Badge></Td>
                  <Td>
                    {x.status === "ACTIVE"
                      ? <ActionButton size="sm" variant="outline" action={setProductStatus.bind(null, x.id, "HIDDEN")}>{p.hide}</ActionButton>
                      : <ActionButton size="sm" variant="outline" action={setProductStatus.bind(null, x.id, "ACTIVE")}>{p.activate}</ActionButton>}
                  </Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
      </Card>
      {total > PER_PAGE && (
        <div className="mt-4 flex items-center gap-3 text-sm">
          {page > 1 && <Link className={buttonClass("outline", "sm")} href={qs({ page: String(page - 1) })}>{d.common.previous}</Link>}
          <span>{page} / {Math.ceil(total / PER_PAGE)}</span>
          {page * PER_PAGE < total && <Link className={buttonClass("outline", "sm")} href={qs({ page: String(page + 1) })}>{d.common.next}</Link>}
        </div>
      )}
    </>
  );
}
