import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getI18n } from "@/lib/i18n/server";
import { localized } from "@/lib/i18n/config";
import { getCurrentUser } from "@/lib/auth";
import { getCart } from "@/lib/cart";
import { db } from "@/lib/db";
import { num } from "@/lib/money";
import { Container } from "@/components/ui/misc";
import { CheckoutForm } from "@/components/checkout/checkout-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.checkout.title, robots: { index: false } };
}

export default async function CheckoutPage() {
  const { d, locale } = await getI18n();
  const [user, cart] = await Promise.all([getCurrentUser(), getCart(locale)]);
  if (!cart.count) redirect("/cart");
  const [addresses, deliveries, payments] = await Promise.all([
    user ? db.address.findMany({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] }) : [],
    db.deliveryMethod.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    db.paymentMethod.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
  ]);
  return (
    <Container className="py-8">
      <h1 className="mb-6 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{d.checkout.title}</h1>
      <CheckoutForm
        user={user ? { firstName: user.firstName, lastName: user.lastName, email: user.email, phone: user.phone } : null}
        addresses={addresses.map(({ userId: _u, createdAt: _c, ...a }) => a)}
        deliveries={deliveries.map((m) => ({ id: m.id, name: localized(m, "name", locale), price: num(m.price), freeAbove: m.freeAbove ? num(m.freeAbove) : null, extraDaysMin: m.extraDaysMin, extraDaysMax: m.extraDaysMax }))}
        payments={payments.map((m) => ({ id: m.id, name: localized(m, "name", locale), price: 0, freeAbove: null, extraDaysMin: 0, extraDaysMax: 0, instructions: localized(m, "instructions", locale) || null }))}
        lines={cart.lines.filter((l) => l.orderable).map((l) => ({ id: l.id, name: l.product.name, quantity: l.quantity, lineTotal: l.lineTotal }))}
        subtotal={cart.subtotal}
        deliveryDaysMin={cart.deliveryDaysMin ?? 1}
        deliveryDaysMax={cart.deliveryDaysMax ?? 3}
      />
    </Container>
  );
}
