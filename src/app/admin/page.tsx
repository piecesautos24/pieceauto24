import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { formatPrice, num, round3 } from "@/lib/money";
import { relative } from "@/lib/admin-format";
import { Badge, Card, CardHeader, Stat } from "@/components/ui/misc";
import { PageHeader } from "@/components/admin/page-header";
import { Table, THead, Th, Td, Tr } from "@/components/admin/table";
import { OrderStatusBadge } from "@/components/account/order-status-badge";

export default async function AdminDashboard() {
  await requireAdmin();
  const { d, locale } = await getI18n();
  const a = d.admin;
  const settings = await getSettings();
  const staleBefore = new Date(Date.now() - settings.staleAfterHours * 3600_000);

  const [orderCount, pendingCount, salesAgg, deliveredAgg, items, activeProducts, pendingReview, suppliers, staleOffers, recent] = await Promise.all([
    db.order.count({ where: { status: { not: "CANCELLED" } } }),
    db.order.count({ where: { status: "PENDING" } }),
    db.order.aggregate({ where: { status: { not: "CANCELLED" } }, _sum: { total: true } }),
    db.order.aggregate({ where: { status: "DELIVERED" }, _sum: { subtotal: true } }),
    db.orderItem.findMany({ where: { order: { status: { not: "CANCELLED" } } }, select: { quantity: true, unitPrice: true, unitCost: true } }),
    db.product.count({ where: { status: "ACTIVE" } }),
    db.product.count({ where: { status: "PENDING_REVIEW" } }),
    db.supplier.findMany({
      orderBy: { name: "asc" },
      include: { connector: { select: { type: true, connectionStatus: true } }, syncLogs: { orderBy: { startedAt: "desc" }, take: 1 } },
    }),
    db.supplierOffer.count({ where: { isAvailable: true, stockUpdatedAt: { lt: staleBefore } } }),
    db.order.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
  ]);

  // Estimated profit: only lines with a known purchase cost
  let profit = 0;
  for (const it of items) if (it.unitCost !== null) profit += (num(it.unitPrice) - num(it.unitCost)) * it.quantity;
  const connected = suppliers.filter((s) => s.status === "ACTIVE" && s.connector?.connectionStatus === "OK").length;

  const jobTone = { SUCCEEDED: "success", PARTIAL: "warning", FAILED: "danger", RUNNING: "info", QUEUED: "neutral" } as const;

  return (
    <>
      <PageHeader title={a.nav.dashboard} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={a.dashboard.totalOrders} value={orderCount} />
        <Stat label={a.dashboard.totalSales} value={formatPrice(num(salesAgg._sum.total), locale)} />
        <Stat label={a.dashboard.revenue} value={formatPrice(num(deliveredAgg._sum.subtotal), locale)} />
        <Stat label={a.dashboard.estimatedProfit} value={formatPrice(round3(profit), locale)} tone="brand" />
        <Stat label={a.dashboard.pendingOrders} value={<Link href="/admin/orders?status=PENDING" className="hover:underline">{pendingCount}</Link>} tone={pendingCount ? "warning" : undefined} />
        <Stat label={a.dashboard.products} value={activeProducts} hint={pendingReview ? <Link href="/admin/products?status=PENDING_REVIEW" className="text-warning hover:underline">{pendingReview} — {a.dashboard.pendingReview}</Link> : undefined} />
        <Stat label={a.dashboard.suppliers} value={`${connected} / ${suppliers.length}`} />
        <Stat label={a.dashboard.staleOffers} value={staleOffers} tone={staleOffers ? "warning" : undefined} hint={`> ${settings.staleAfterHours} h`} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title={a.dashboard.syncStatus} action={<Link href="/admin/sync" className="text-sm font-semibold text-brand hover:underline">{a.nav.sync}</Link>} />
          <Table>
            <THead><tr><Th>{a.sourcing.supplier}</Th><Th>{a.suppliers.connection}</Th><Th>{a.sync.lastSyncDate}</Th><Th>{a.common.status}</Th></tr></THead>
            <tbody>
              {suppliers.map((s) => {
                const log = s.syncLogs[0];
                return (
                  <Tr key={s.id}>
                    <Td><Link href={`/admin/suppliers/${s.id}`} className="font-semibold hover:text-brand">{s.name}</Link> {s.isDemo && <Badge tone="brand">{a.common.demo}</Badge>}</Td>
                    <Td><Badge tone={s.connector?.connectionStatus === "OK" ? "success" : s.connector?.connectionStatus === "ERROR" ? "danger" : "neutral"}>{a.suppliers.connectionStatus[s.connector?.connectionStatus ?? "UNTESTED"]}</Badge></Td>
                    <Td className="whitespace-nowrap text-muted">{relative(s.lastSyncAt, locale)}</Td>
                    <Td>{log ? <Badge tone={jobTone[log.status]}>{a.sync.jobStatus[log.status]}</Badge> : <span className="text-muted">{a.common.never}</span>}</Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        </Card>
        <Card>
          <CardHeader title={a.dashboard.recentOrders} action={<Link href="/admin/orders" className="text-sm font-semibold text-brand hover:underline">{d.common.viewAll}</Link>} />
          <Table>
            <THead><tr><Th>{a.orders.number}</Th><Th>{a.orders.customer}</Th><Th>{a.common.status}</Th><Th className="text-end">{a.orders.total}</Th></tr></THead>
            <tbody>
              {recent.map((o) => (
                <Tr key={o.id}>
                  <Td><Link href={`/admin/orders/${o.id}`} className="whitespace-nowrap font-mono text-xs font-semibold text-brand hover:underline">{o.number}</Link></Td>
                  <Td>{o.customerName}<p className="text-xs text-muted">{relative(o.createdAt, locale)}</p></Td>
                  <Td><OrderStatusBadge status={o.status} label={d.orderStatus[o.status]} /></Td>
                  <Td className="text-end font-semibold tabular whitespace-nowrap">{formatPrice(num(o.total), locale)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </Card>
      </div>
    </>
  );
}
