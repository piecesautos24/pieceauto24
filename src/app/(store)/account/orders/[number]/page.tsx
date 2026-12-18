import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, Repeat } from "lucide-react";
import type { OrderStatus } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { localized } from "@/lib/i18n/config";
import { db } from "@/lib/db";
import { formatPrice, num } from "@/lib/money";
import { reorder } from "@/app/actions/account";
import { Card, CardHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { OrderStatusBadge } from "@/components/account/order-status-badge";
import { cn } from "@/lib/utils";

const FLOW: OrderStatus[] = ["PENDING", "CONFIRMED", "PROCESSING", "ORDERED_FROM_SUPPLIER", "READY_FOR_DELIVERY", "SHIPPED", "DELIVERED"];

export default async function OrderDetail({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const user = await requireUser();
  const { d, locale } = await getI18n();
  // Customer view: no supplier, cost or internal fields are selected.
  const order = await db.order.findFirst({
    where: { number, userId: user.id },
    select: {
      number: true, status: true, createdAt: true, subtotal: true, deliveryFee: true, total: true, cancelReason: true,
      shipFullName: true, shipPhone: true, shipLine1: true, shipLine2: true, shipCity: true, shipGovernorate: true, shipPostalCode: true,
      deliveryMethod: { select: { nameFr: true, nameAr: true, nameEn: true } },
      paymentMethod: { select: { nameFr: true, nameAr: true, nameEn: true } },
      payments: { select: { status: true } },
      items: { select: { id: true, productName: true, productRef: true, quantity: true, unitPrice: true, product: { select: { slug: true } } } },
      history: { select: { status: true, createdAt: true }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!order) notFound();
  const df = new Intl.DateTimeFormat(locale === "ar" ? "ar-TN-u-nu-latn" : locale, { dateStyle: "medium", timeStyle: "short" });
  const reached = new Map(order.history.map((h) => [h.status, h.createdAt]));
  const currentIdx = FLOW.indexOf(order.status);
  const reorderAction = reorder.bind(null, order.number);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/account/orders" className="text-sm text-muted hover:text-brand">← {d.account.orders}</Link>
          <h2 className="mt-1 flex items-center gap-3 text-xl font-bold"><span className="font-mono">{order.number}</span><OrderStatusBadge status={order.status} label={d.orderStatus[order.status]} /></h2>
          <p className="text-sm text-muted">{df.format(order.createdAt)}</p>
        </div>
        <form action={reorderAction}><Button variant="outline"><Repeat className="h-4 w-4" />{d.account.reorder}</Button></form>
      </div>

      <Card>
        <CardHeader title={d.account.tracking} />
        <div className="p-5">
          {order.status === "CANCELLED" ? (
            <p className="text-sm text-danger">{d.orderStatus.CANCELLED}{order.cancelReason ? ` — ${order.cancelReason}` : ""}</p>
          ) : (
            <ol className="grid gap-3 sm:grid-cols-7">
              {FLOW.map((s, i) => {
                const done = i <= currentIdx;
                const at = reached.get(s);
                return (
                  <li key={s} className="flex items-center gap-3 sm:flex-col sm:items-start sm:gap-2">
                    <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold", done ? "bg-brand text-white" : "bg-subtle text-muted")}>{done ? <Check className="h-4 w-4" /> : i + 1}</span>
                    <div>
                      <p className={cn("text-xs font-semibold", !done && "text-muted")}>{d.orderStatus[s]}</p>
                      {at && <p className="text-[11px] text-muted">{df.format(at)}</p>}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader title={d.account.deliveryAddress} />
          <div className="p-5 text-sm leading-relaxed">
            <p className="font-semibold">{order.shipFullName}</p>
            <p>{order.shipLine1}{order.shipLine2 ? `, ${order.shipLine2}` : ""}</p>
            <p>{order.shipPostalCode} {order.shipCity}, {order.shipGovernorate}</p>
            <p dir="ltr" className="text-start">{order.shipPhone}</p>
            {order.deliveryMethod && <p className="mt-2 text-muted">{localized(order.deliveryMethod, "name", locale)}</p>}
          </div>
        </Card>
        <Card>
          <CardHeader title={d.account.payment} />
          <div className="p-5 text-sm">
            {order.paymentMethod && <p className="font-semibold">{localized(order.paymentMethod, "name", locale)}</p>}
            {order.payments[0] && <p className="text-muted">{d.paymentStatus[order.payments[0].status]}</p>}
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader title={d.account.items} />
        <ul className="divide-y divide-border">
          {order.items.map((it) => (
            <li key={it.id} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
              <div className="min-w-0">
                {it.product ? <Link href={`/p/${it.product.slug}`} className="font-semibold hover:text-brand">{it.productName}</Link> : <span className="font-semibold">{it.productName}</span>}
                {it.productRef && <p className="font-mono text-xs text-muted" dir="ltr">{it.productRef}</p>}
              </div>
              <span className="shrink-0 tabular">{it.quantity} × {formatPrice(num(it.unitPrice), locale)}</span>
            </li>
          ))}
        </ul>
        <dl className="space-y-1 border-t border-border px-5 py-4 text-sm">
          <div className="flex justify-between"><dt>{d.cart.subtotal}</dt><dd className="tabular">{formatPrice(num(order.subtotal), locale)}</dd></div>
          <div className="flex justify-between"><dt>{d.cart.delivery}</dt><dd className="tabular">{num(order.deliveryFee) === 0 ? d.cart.free : formatPrice(num(order.deliveryFee), locale)}</dd></div>
          <div className="flex justify-between text-base font-bold"><dt>{d.cart.total}</dt><dd className="tabular">{formatPrice(num(order.total), locale)}</dd></div>
        </dl>
      </Card>
    </div>
  );
}
