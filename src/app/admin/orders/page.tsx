import Link from "next/link";
import type { OrderStatus, Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { db } from "@/lib/db";
import { formatPrice, num } from "@/lib/money";
import { dateTime } from "@/lib/admin-format";
import { orderProfit } from "@/lib/sourcing/service";
import { Card, Badge } from "@/components/ui/misc";
import { Input } from "@/components/ui/form";
import { Button, buttonClass } from "@/components/ui/button";
import { PageHeader } from "@/components/admin/page-header";
import { Table, THead, Th, Td, Tr } from "@/components/admin/table";
import { OrderStatusBadge } from "@/components/account/order-status-badge";
import { cn } from "@/lib/utils";

const STATUSES: OrderStatus[] = ["PENDING", "CONFIRMED", "PROCESSING", "ORDERED_FROM_SUPPLIER", "READY_FOR_DELIVERY", "SHIPPED", "DELIVERED", "CANCELLED"];

export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  await requireAdmin();
  const { d, locale } = await getI18n();
  const o = d.admin.orders;
  const sp = await searchParams;
  const status = STATUSES.includes(sp.status as OrderStatus) ? (sp.status as OrderStatus) : undefined;
  const q = sp.q?.trim() ?? "";
  const where: Prisma.OrderWhereInput = {
    ...(status ? { status } : {}),
    ...(q ? { OR: [{ number: { contains: q, mode: "insensitive" } }, { customerName: { contains: q, mode: "insensitive" } }, { customerEmail: { contains: q, mode: "insensitive" } }, { customerPhone: { contains: q } }] } : {}),
  };
  const [orders, counts] = await Promise.all([
    db.order.findMany({ where, orderBy: { createdAt: "desc" }, take: 100, include: { items: { select: { quantity: true, unitPrice: true, unitCost: true, verificationStatus: true } } } }),
    db.order.groupBy({ by: ["status"], _count: true }),
  ]);
  const c = Object.fromEntries(counts.map((x) => [x.status, x._count]));
  return (
    <>
      <PageHeader title={o.title} />
      <nav className="no-scrollbar mb-4 flex gap-1 overflow-x-auto" aria-label={o.filterStatus}>
        <Link href="/admin/orders" className={cn(buttonClass(status ? "ghost" : "dark", "sm"))}>{d.admin.common.all}</Link>
        {STATUSES.map((s) => (
          <Link key={s} href={`/admin/orders?status=${s}`} className={buttonClass(status === s ? "dark" : "ghost", "sm")}>{d.orderStatus[s]} <span className="tabular opacity-70">{c[s] ?? 0}</span></Link>
        ))}
      </nav>
      <form className="mb-4 flex max-w-lg gap-2">
        {status && <input type="hidden" name="status" value={status} />}
        <Input name="q" defaultValue={q} placeholder={`${o.number}, ${o.customer}, e-mail, ${d.checkout.phone}`} />
        <Button variant="dark">{d.common.search}</Button>
      </form>
      <Card>
        <Table>
          <THead><tr><Th>{o.number}</Th><Th>{d.account.date}</Th><Th>{o.customer}</Th><Th>{o.items}</Th><Th>{d.admin.common.status}</Th><Th className="text-end">{o.total}</Th><Th className="text-end">{o.profit}</Th></tr></THead>
          <tbody>
            {orders.map((x) => {
              const pr = orderProfit(x.items);
              const unverified = x.items.filter((i) => i.verificationStatus !== "CONFIRMED").length;
              return (
                <Tr key={x.id}>
                  <Td className="whitespace-nowrap"><Link href={`/admin/orders/${x.id}`} className="font-mono font-semibold text-brand hover:underline">{x.number}</Link></Td>
                  <Td className="whitespace-nowrap">{dateTime(x.createdAt, locale)}</Td>
                  <Td>{x.customerName}<p className="text-xs text-muted" dir="ltr">{x.customerPhone}</p></Td>
                  <Td className="tabular">{x.items.reduce((s, i) => s + i.quantity, 0)} {unverified > 0 && x.status === "PENDING" && <Badge tone="warning">{unverified} {o.verification.UNVERIFIED}</Badge>}</Td>
                  <Td><OrderStatusBadge status={x.status} label={d.orderStatus[x.status]} /></Td>
                  <Td className="text-end font-semibold tabular whitespace-nowrap">{formatPrice(num(x.total), locale)}</Td>
                  <Td className="text-end tabular whitespace-nowrap text-success">{pr.profit !== null ? formatPrice(pr.profit, locale) : "—"}</Td>
                </Tr>
              );
            })}
            {orders.length === 0 && <Tr><Td colSpan={7} className="py-8 text-center text-muted">{d.admin.common.empty}</Td></Tr>}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
