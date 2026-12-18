import { Package } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { db } from "@/lib/db";
import { num } from "@/lib/money";
import { EmptyState } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";
import { OrdersTable } from "@/components/account/orders-table";

export default async function OrdersPage() {
  const user = await requireUser();
  const { d, locale } = await getI18n();
  const orders = await db.order.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, include: { _count: { select: { items: true } } } });
  return (
    <section>
      <h2 className="mb-3 text-lg font-bold">{d.account.orders}</h2>
      {orders.length ? (
        <OrdersTable d={d} locale={locale} orders={orders.map((o) => ({ number: o.number, createdAt: o.createdAt, status: o.status, total: num(o.total), items: o._count.items }))} />
      ) : (
        <EmptyState icon={<Package className="h-10 w-10" />} title={d.account.noOrders} action={<ButtonLink href="/">{d.cart.continueShopping}</ButtonLink>} />
      )}
    </section>
  );
}
