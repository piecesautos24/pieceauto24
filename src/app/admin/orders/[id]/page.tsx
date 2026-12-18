import Link from "next/link";
import { notFound } from "next/navigation";
import { Mail, MessageCircle, Phone, Wand2 } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { db } from "@/lib/db";
import { formatPrice, num } from "@/lib/money";
import { dateTime } from "@/lib/admin-format";
import { NEXT_STATUSES } from "@/lib/orders/service";
import { orderProfit, rankedOffersForProduct } from "@/lib/sourcing/service";
import { autoSelectSupplier, markPaymentPaid, saveInternalNote, selectSupplierOffer } from "@/app/admin/actions/orders";
import { Alert, Badge, Card, CardHeader } from "@/components/ui/misc";
import { Textarea } from "@/components/ui/form";
import { PageHeader } from "@/components/admin/page-header";
import { OffersTable } from "@/components/admin/offers-table";
import { ActionButton, SubmitButton } from "@/components/admin/ui";
import { RefundForm, StatusForm, VerifyItem } from "@/components/admin/order-widgets";
import { OrderStatusBadge } from "@/components/account/order-status-badge";

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin();
  const { d, locale } = await getI18n();
  const o = d.admin.orders;
  const order = await db.order.findUnique({
    where: { id },
    include: {
      items: { include: { supplier: { select: { name: true } }, product: { select: { id: true, slug: true } } } },
      payments: true,
      history: { orderBy: { createdAt: "asc" } },
      deliveryMethod: true,
      paymentMethod: true,
      user: { select: { id: true, email: true } },
    },
  });
  if (!order) notFound();
  const locked = ["SHIPPED", "DELIVERED", "CANCELLED"].includes(order.status);
  const itemOffers = await Promise.all(order.items.map((it) => (it.productId ? rankedOffersForProduct(it.productId, it.quantity) : Promise.resolve({ sellingPrice: null, offers: [] }))));
  const pr = orderProfit(order.items);
  const allVerified = order.items.every((i) => i.verificationStatus === "CONFIRMED" && i.offerId);
  const phoneDigits = order.customerPhone.replace(/[^\d]/g, "");
  const vTone = { UNVERIFIED: "warning", CONFIRMED: "success", UNAVAILABLE: "danger" } as const;

  return (
    <>
      <PageHeader
        title={<span className="flex flex-wrap items-center gap-3"><span className="font-mono">{order.number}</span><OrderStatusBadge status={order.status} label={d.orderStatus[order.status]} /></span>}
        subtitle={dateTime(order.createdAt, locale)}
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          {order.status === "PENDING" && !allVerified && <Alert tone="warning">{o.verifyRequired}</Alert>}
          <Card>
            <CardHeader title={o.sourcing} subtitle={d.admin.internalOnly} />
            <ul className="divide-y divide-border">
              {order.items.map((it, idx) => {
                const r = itemOffers[idx];
                return (
                  <li key={it.id} className="p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        {it.product ? <Link href={`/admin/products/${it.product.id}`} className="font-semibold hover:text-brand">{it.productName}</Link> : <span className="font-semibold">{it.productName}</span>}
                        <p className="font-mono text-xs text-muted">{it.productRef}</p>
                        <p className="mt-1 text-sm">
                          {it.quantity} × <b className="tabular">{formatPrice(num(it.unitPrice), locale)}</b>
                          {" · "}{o.unitCost}: <b className="tabular">{it.unitCost ? formatPrice(num(it.unitCost), locale) : "—"}</b>
                          {" · "}{d.admin.sourcing.supplier}: <b>{it.supplier?.name ?? o.noSupplier}</b>
                          {it.supplierSelection && <Badge className="ms-1">{o.selection[it.supplierSelection as "AUTO" | "MANUAL"]}</Badge>}
                        </p>
                      </div>
                      <div className="text-end">
                        <Badge tone={vTone[it.verificationStatus]}>{o.verification[it.verificationStatus]}</Badge>
                        {it.verifiedAt && <p className="text-[11px] text-muted">{dateTime(it.verifiedAt, locale)}</p>}
                        {it.verificationNote && <p className="text-[11px] text-muted">{it.verificationNote}</p>}
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <VerifyItem itemId={it.id} hasOffer={!!it.offerId} locked={locked} />
                      {!locked && <ActionButton size="sm" variant="ghost" action={autoSelectSupplier.bind(null, it.id)}><Wand2 className="h-3.5 w-3.5" />{o.autoSelect}</ActionButton>}
                    </div>
                    <details className="mt-3 rounded-md border border-border">
                      <summary className="cursor-pointer px-3 py-2 text-sm font-semibold">{o.selectSupplier} ({r.offers.length})</summary>
                      <OffersTable
                        d={d}
                        locale={locale}
                        offers={r.offers}
                        sellingPrice={num(it.unitPrice)}
                        action={locked ? undefined : (offer) => offer.id === it.offerId
                          ? <Badge tone="success">✓</Badge>
                          : <ActionButton size="sm" variant="outline" action={selectSupplierOffer.bind(null, it.id, offer.id)} disabled={!offer.isAvailable}>{o.selectSupplier}</ActionButton>}
                      />
                    </details>
                  </li>
                );
              })}
            </ul>
            <dl className="grid grid-cols-2 gap-2 border-t border-border p-4 text-sm sm:grid-cols-4">
              <div><dt className="text-muted">{d.cart.subtotal}</dt><dd className="font-semibold tabular">{formatPrice(num(order.subtotal), locale)}</dd></div>
              <div><dt className="text-muted">{d.cart.delivery}</dt><dd className="font-semibold tabular">{formatPrice(num(order.deliveryFee), locale)}</dd></div>
              <div><dt className="text-muted">{o.cost}</dt><dd className="font-semibold tabular">{formatPrice(pr.cost, locale)}</dd></div>
              <div><dt className="text-muted">{o.profit}</dt><dd className="font-bold tabular text-success">{pr.profit !== null ? formatPrice(pr.profit, locale) : "—"}</dd></div>
            </dl>
          </Card>

          <Card>
            <CardHeader title={o.payments} />
            <ul className="divide-y divide-border text-sm">
              {order.payments.map((p) => (
                <li key={p.id} className="p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span><b>{p.methodCode}</b> · <span className="tabular">{formatPrice(num(p.amount), locale)}</span> · <Badge tone={p.status === "PAID" ? "success" : p.status === "PENDING" ? "warning" : "neutral"}>{d.paymentStatus[p.status]}</Badge></span>
                    {p.status === "PENDING" && <ActionButton size="sm" variant="outline" action={markPaymentPaid.bind(null, p.id)}>{o.markPaid}</ActionButton>}
                  </div>
                  {num(p.refundedAmount) > 0 && <p className="mt-1 text-xs text-muted">{o.refundAmount}: {formatPrice(num(p.refundedAmount), locale)}</p>}
                  {p.note && <p className="mt-1 whitespace-pre-line text-xs text-muted">{p.note}</p>}
                  {(p.status === "PAID" || p.status === "PARTIALLY_REFUNDED") && <RefundForm paymentId={p.id} max={Math.round((num(p.amount) - num(p.refundedAmount)) * 1000) / 1000} />}
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title={o.changeStatus} />
            <div className="p-4">
              {NEXT_STATUSES[order.status].length ? <StatusForm orderId={order.id} next={NEXT_STATUSES[order.status]} /> : <p className="text-sm text-muted">—</p>}
              {order.cancelReason && <p className="mt-3 text-sm text-danger">{o.cancelReason}: {order.cancelReason}</p>}
            </div>
          </Card>
          <Card>
            <CardHeader title={o.customer} />
            <div className="space-y-1 p-4 text-sm">
              <p className="font-semibold">{order.customerName}</p>
              <p>{order.shipLine1}{order.shipLine2 ? `, ${order.shipLine2}` : ""}</p>
              <p>{order.shipPostalCode} {order.shipCity}, {order.shipGovernorate}</p>
              <p className="text-muted">{order.deliveryMethod?.nameFr} · {order.paymentMethod?.nameFr}</p>
              {order.customerNote && <Alert tone="info" className="mt-2">{order.customerNote}</Alert>}
              <div className="flex flex-wrap gap-2 pt-3">
                <a href={`mailto:${order.customerEmail}?subject=${encodeURIComponent(`PieceAuto24 — ${order.number}`)}`} className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs font-semibold hover:border-brand"><Mail className="h-3.5 w-3.5" />E-mail</a>
                <a href={`tel:${order.customerPhone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs font-semibold hover:border-brand"><Phone className="h-3.5 w-3.5" />{order.customerPhone}</a>
                {phoneDigits.length >= 8 && <a href={`https://wa.me/${phoneDigits}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs font-semibold hover:border-brand"><MessageCircle className="h-3.5 w-3.5" />{o.whatsapp}</a>}
              </div>
              {order.user && <p className="pt-2 text-xs text-muted">{order.user.email}</p>}
            </div>
          </Card>
          <Card>
            <CardHeader title={o.internalNote} />
            <form action={saveInternalNote} className="space-y-2 p-4">
              <input type="hidden" name="orderId" value={order.id} />
              <Textarea name="internalNote" defaultValue={order.internalNote ?? ""} />
              <SubmitButton size="sm" variant="dark">{d.common.save}</SubmitButton>
            </form>
          </Card>
          <Card>
            <CardHeader title={o.history} />
            <ol className="space-y-2 p-4 text-sm">
              {order.history.map((h) => (
                <li key={h.id} className="flex gap-2">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" />
                  <div><p className="font-semibold">{d.orderStatus[h.status]}</p><p className="text-xs text-muted">{dateTime(h.createdAt, locale)}{h.note ? ` — ${h.note}` : ""}</p></div>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </>
  );
}
