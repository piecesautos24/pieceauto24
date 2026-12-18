import Link from "next/link";
import type { OrderStatus } from "@prisma/client";
import type { Dictionary } from "@/lib/i18n/types";
import { formatPrice } from "@/lib/money";
import { OrderStatusBadge } from "./order-status-badge";

export function OrdersTable({ d, locale, orders }: { d: Dictionary; locale: string; orders: { number: string; createdAt: Date; status: OrderStatus; total: number; items: number }[] }) {
  const df = new Intl.DateTimeFormat(locale === "ar" ? "ar-TN-u-nu-latn" : locale, { dateStyle: "medium" });
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-sm">
        <thead className="bg-subtle text-start text-xs uppercase text-muted">
          <tr>
            <th className="px-4 py-2.5 text-start">{d.account.orderNumber}</th>
            <th className="px-4 py-2.5 text-start">{d.account.date}</th>
            <th className="px-4 py-2.5 text-start">{d.account.status}</th>
            <th className="px-4 py-2.5 text-end">{d.common.total}</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.number} className="border-t border-border">
              <td className="px-4 py-3"><Link href={`/account/orders/${o.number}`} className="font-mono font-semibold text-brand hover:underline">{o.number}</Link></td>
              <td className="px-4 py-3 whitespace-nowrap">{df.format(o.createdAt)}</td>
              <td className="px-4 py-3"><OrderStatusBadge status={o.status} label={d.orderStatus[o.status]} /></td>
              <td className="px-4 py-3 text-end font-semibold tabular whitespace-nowrap">{formatPrice(o.total, locale)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
