import Link from "next/link";
import { notFound } from "next/navigation";
import { Trash2 } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { formatPrice, num } from "@/lib/money";
import { dateTime, relative } from "@/lib/admin-format";
import { isStale } from "@/lib/sourcing/ranking";
import { getConnector } from "@/lib/suppliers/connectors";
import { deleteSupplier } from "@/app/admin/actions/suppliers";
import { Badge, Card, CardHeader } from "@/components/ui/misc";
import { PageHeader } from "@/components/admin/page-header";
import { SupplierForm } from "@/components/admin/supplier-form";
import { SupplierTools } from "@/components/admin/supplier-tools";
import { ConfirmAction } from "@/components/admin/ui";
import { Table, THead, Th, Td, Tr } from "@/components/admin/table";

export default async function SupplierPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin();
  const { d, locale } = await getI18n();
  const s = d.admin.suppliers;
  const settings = await getSettings();
  const supplier = await db.supplier.findUnique({ where: { id }, include: { connector: true } });
  if (!supplier) notFound();
  const [offers, offerCount, logs] = await Promise.all([
    db.supplierOffer.findMany({ where: { supplierId: id }, orderBy: { updatedAt: "desc" }, take: 30, include: { product: { select: { id: true, nameFr: true, status: true } } } }),
    db.supplierOffer.count({ where: { supplierId: id } }),
    db.syncLog.findMany({ where: { supplierId: id }, orderBy: { startedAt: "desc" }, take: 5 }),
  ]);
  const caps = supplier.connector ? getConnector(supplier.connector.type, supplier.connector.config).capabilities : null;
  const conn = supplier.connector;

  return (
    <>
      <PageHeader
        title={<>{supplier.name} {supplier.isDemo && <Badge tone="brand" className="align-middle">{d.admin.common.demo}</Badge>}</>}
        subtitle={<>{s.lastSync}: {relative(supplier.lastSyncAt, locale)} · {s.connection}: {s.connectionStatus[conn?.connectionStatus ?? "UNTESTED"]}{conn?.lastTestMessage ? ` — ${conn.lastTestMessage}` : ""}</>}
        actions={<ConfirmAction variant="outline" className="text-danger" action={deleteSupplier.bind(null, id)}><Trash2 className="h-4 w-4" />{s.deleteSupplier}</ConfirmAction>}
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <SupplierForm supplier={{ ...supplier, connector: conn ? { type: conn.type, endpointUrl: conn.endpointUrl, config: conn.config, hasCredentials: !!conn.credentialsEnc } : null }} />
        <div className="space-y-6">
          <Card>
            <CardHeader title={s.connection} />
            <div className="p-5"><SupplierTools id={id} canRemote={!!caps?.remoteFetch} canImport={!!caps?.fileImport} canLookup={!!caps?.referenceLookup} /></div>
          </Card>
          <Card>
            <CardHeader title={d.admin.sync.history} action={<Link href="/admin/sync" className="text-sm font-semibold text-brand">{d.common.viewAll}</Link>} />
            <ul className="divide-y divide-border text-sm">
              {logs.length === 0 && <li className="p-4 text-muted">{d.admin.common.never}</li>}
              {logs.map((l) => (
                <li key={l.id} className="p-4">
                  <div className="flex justify-between"><span>{dateTime(l.startedAt, locale)}</span><Badge tone={l.status === "SUCCEEDED" ? "success" : l.status === "FAILED" ? "danger" : "warning"}>{d.admin.sync.jobStatus[l.status]}</Badge></div>
                  <p className="mt-1 text-xs text-muted">{d.admin.sync.received} {l.received} · {d.admin.sync.imported} {l.imported} · {d.admin.sync.updated} {l.updated} · {d.admin.sync.unavailable} {l.unavailable} · {d.admin.sync.errors} {l.errorCount}</p>
                  {l.message && <p className="mt-1 text-xs text-danger">{l.message}</p>}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
      <Card className="mt-6">
        <CardHeader title={`${s.offers} (${offerCount})`} subtitle={d.admin.internalOnly} />
        <Table>
          <THead><tr><Th>SKU</Th><Th>{d.admin.products.title}</Th><Th>{d.admin.sourcing.purchasePrice}</Th><Th>{d.admin.sourcing.stock}</Th><Th>{d.admin.sourcing.lastUpdate}</Th><Th>Match</Th></tr></THead>
          <tbody>
            {offers.map((o) => (
              <Tr key={o.id} className={o.isAvailable ? "" : "opacity-50"}>
                <Td className="font-mono text-xs">{o.supplierSku}</Td>
                <Td>
                  {o.product ? <Link href={`/admin/products/${o.product.id}`} className="hover:text-brand">{o.product.nameFr}</Link> : <span className="text-muted">—</span>}
                  <p className="text-xs text-muted">{o.supplierProductName}</p>
                </Td>
                <Td className="tabular whitespace-nowrap">{formatPrice(num(o.purchasePrice), locale)}</Td>
                <Td className="tabular">{o.stockQty}</Td>
                <Td className="whitespace-nowrap">{relative(o.stockUpdatedAt, locale)} {isStale(o.stockUpdatedAt, settings.staleAfterHours) && <Badge tone="warning">{d.admin.sourcing.stale}</Badge>}</Td>
                <Td><Badge tone={o.matchMethod === "NEW" ? "warning" : "neutral"}>{o.matchMethod ?? "—"}</Badge></Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
