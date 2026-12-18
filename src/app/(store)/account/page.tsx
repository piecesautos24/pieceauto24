import Link from "next/link";
import { MapPin, Package, User } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { db } from "@/lib/db";
import { num } from "@/lib/money";
import { Card, EmptyState } from "@/components/ui/misc";
import { OrdersTable } from "@/components/account/orders-table";

export default async function AccountHome() {
  const user = await requireUser();
  const { d, locale } = await getI18n();
  const orders = await db.order.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 5, include: { _count: { select: { items: true } } } });
  const tiles = [
    { href: "/account/orders", label: d.account.orders, icon: Package },
    { href: "/account/addresses", label: d.account.addresses, icon: MapPin },
    { href: "/account/profile", label: d.account.profile, icon: User },
  ];
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        {tiles.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href}><Card className="flex items-center gap-3 p-4 hover:border-brand"><Icon className="h-6 w-6 text-brand" /><span className="font-semibold">{label}</span></Card></Link>
        ))}
      </div>
      <section>
        <h2 className="mb-3 text-lg font-bold">{d.account.orders}</h2>
        {orders.length ? (
          <OrdersTable d={d} locale={locale} orders={orders.map((o) => ({ number: o.number, createdAt: o.createdAt, status: o.status, total: num(o.total), items: o._count.items }))} />
        ) : (
          <EmptyState icon={<Package className="h-10 w-10" />} title={d.account.noOrders} />
        )}
      </section>
    </div>
  );
}
