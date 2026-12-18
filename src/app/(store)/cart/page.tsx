import Link from "next/link";
import type { Metadata } from "next";
import { ShoppingCart } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { fmt } from "@/lib/i18n/config";
import { getCart } from "@/lib/cart";
import { db } from "@/lib/db";
import { formatPrice, num } from "@/lib/money";
import { deliveryFee } from "@/lib/delivery";
import { Container, EmptyState, Card } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";
import { ProductImage } from "@/components/product/product-image";
import { AvailabilityLabel } from "@/components/product/availability";
import { CartLineControls } from "@/components/cart/cart-line-controls";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.cart.title, robots: { index: false } };
}

export default async function CartPage() {
  const { d, locale } = await getI18n();
  const cart = await getCart(locale);
  const methods = await db.deliveryMethod.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } });
  const cheapest = methods.length ? Math.min(...methods.map((m) => deliveryFee(m, cart.subtotal))) : 0;
  const freeFrom = methods.map((m) => (m.freeAbove ? num(m.freeAbove) : null)).filter((x): x is number => x !== null).sort((a, b) => a - b)[0];

  if (!cart.lines.length) {
    return (
      <Container className="py-12">
        <h1 className="mb-6 font-display text-2xl font-extrabold">{d.cart.title}</h1>
        <EmptyState icon={<ShoppingCart className="h-10 w-10" />} title={d.cart.empty} text={d.cart.emptyHint} action={<ButtonLink href="/">{d.cart.continueShopping}</ButtonLink>} />
      </Container>
    );
  }

  return (
    <Container className="py-8">
      <h1 className="mb-6 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{d.cart.title} <span className="text-base font-medium text-muted">({fmt(d.cart.items, { count: cart.count })})</span></h1>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <ul className="space-y-3">
          {cart.lines.map((l) => (
            <li key={l.id}>
              <Card className={`flex gap-3 p-3 sm:gap-4 sm:p-4 ${l.orderable ? "" : "opacity-70"}`}>
                <Link href={`/p/${l.product.slug}`} className="h-20 w-20 shrink-0 overflow-hidden rounded-md border border-border sm:h-24 sm:w-24">
                  <ProductImage src={l.product.image} alt={l.product.name} icon={l.product.icon} iconClassName="h-9 w-9" />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      {l.product.brand && <p className="text-xs font-bold uppercase text-muted">{l.product.brand}</p>}
                      <Link href={`/p/${l.product.slug}`} className="line-clamp-2 text-sm font-semibold hover:text-brand">{l.product.name}</Link>
                      {(l.product.oemRef ?? l.product.mpn) && <p className="truncate font-mono text-xs text-muted" dir="ltr">{l.product.oemRef ?? l.product.mpn}</p>}
                    </div>
                    <p className="shrink-0 text-base font-extrabold tabular">{formatPrice(l.lineTotal, locale)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    <AvailabilityLabel value={l.product.availability} className="text-xs" />
                    <span className="text-muted tabular">{formatPrice(l.product.price, locale)} × {l.quantity}</span>
                  </div>
                  {!l.orderable && <p className="text-xs text-danger">{d.cart.unavailableItem}</p>}
                  <div className="mt-auto pt-2"><CartLineControls lineId={l.id} quantity={l.quantity} /></div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
        <aside>
          <Card className="sticky top-36 p-5">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt>{d.cart.subtotal}</dt><dd className="font-semibold tabular">{formatPrice(cart.subtotal, locale)}</dd></div>
              <div className="flex justify-between">
                <dt>{d.cart.delivery}</dt>
                <dd className="tabular">{cheapest === 0 ? d.cart.free : `${d.cart.deliveryFrom} ${formatPrice(cheapest, locale)}`}</dd>
              </div>
              {freeFrom && cart.subtotal < freeFrom && <p className="text-xs text-muted">{d.cart.free} ≥ {formatPrice(freeFrom, locale)}</p>}
              {cart.deliveryDaysMin !== null && (
                <div className="flex justify-between text-muted"><dt>{d.cart.estimatedDelivery}</dt><dd>{fmt(d.availability.deliveryShort, { min: cart.deliveryDaysMin, max: cart.deliveryDaysMax ?? cart.deliveryDaysMin })}</dd></div>
              )}
              <div className="flex justify-between border-t border-border pt-3 text-base"><dt className="font-bold">{d.cart.total}</dt><dd className="font-extrabold tabular">{formatPrice(cart.subtotal + cheapest, locale)}</dd></div>
            </dl>
            <ButtonLink href="/checkout" size="lg" className={`mt-5 w-full ${cart.count === 0 ? "pointer-events-none opacity-50" : ""}`} aria-disabled={cart.count === 0}>{d.cart.checkout}</ButtonLink>
            <ButtonLink href="/" variant="ghost" className="mt-2 w-full">{d.cart.continueShopping}</ButtonLink>
          </Card>
        </aside>
      </div>
    </Container>
  );
}
