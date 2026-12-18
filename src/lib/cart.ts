import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { db } from "./db";
import { getCurrentUser } from "./auth";
import { cardSelect, toCard, type ProductCard } from "./catalog/queries";
import { round3 } from "./money";
import type { Locale } from "./i18n/config";

export const CART_COOKIE = "pa24_cart";
export const MAX_QTY = 50;

/** Return the cart id for this visitor (user cart when logged in), creating it when `create` is set. */
export async function resolveCartId(create = false): Promise<string | null> {
  const jar = await cookies();
  const user = await getCurrentUser();
  const cookieId = jar.get(CART_COOKIE)?.value ?? null;
  if (user) {
    const userCart = await db.cart.findFirst({ where: { userId: user.id }, orderBy: { updatedAt: "desc" } });
    if (userCart) return userCart.id;
    if (cookieId) {
      // Attach the anonymous cart to the user
      const anon = await db.cart.findUnique({ where: { id: cookieId } });
      if (anon && !anon.userId) {
        await db.cart.update({ where: { id: anon.id }, data: { userId: user.id } });
        return anon.id;
      }
    }
    if (!create) return null;
    return (await db.cart.create({ data: { userId: user.id } })).id;
  }
  if (cookieId && (await db.cart.findUnique({ where: { id: cookieId }, select: { id: true, userId: true } }))?.userId === null) return cookieId;
  if (!create) return null;
  const cart = await db.cart.create({ data: {} });
  jar.set(CART_COOKIE, cart.id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 60 });
  return cart.id;
}

/** Merge an anonymous cart into the user's cart after login/registration. */
export async function mergeGuestCart(userId: string) {
  const jar = await cookies();
  const cookieId = jar.get(CART_COOKIE)?.value;
  if (!cookieId) return;
  const anon = await db.cart.findUnique({ where: { id: cookieId }, include: { items: true } });
  if (!anon || anon.userId) return;
  const target = await db.cart.findFirst({ where: { userId }, orderBy: { updatedAt: "desc" } });
  if (!target) {
    await db.cart.update({ where: { id: anon.id }, data: { userId } });
    return;
  }
  for (const it of anon.items) {
    await db.cartItem.upsert({
      where: { cartId_productId: { cartId: target.id, productId: it.productId } },
      create: { cartId: target.id, productId: it.productId, quantity: it.quantity },
      update: { quantity: { increment: it.quantity } },
    });
  }
  await db.cart.delete({ where: { id: anon.id } });
  jar.delete(CART_COOKIE);
}

export type CartLine = { id: string; productId: string; quantity: number; product: ProductCard; lineTotal: number; orderable: boolean };
export type CartView = { id: string | null; lines: CartLine[]; count: number; subtotal: number; deliveryDaysMin: number | null; deliveryDaysMax: number | null };

export const getCart = cache(async (locale: Locale): Promise<CartView> => {
  const id = await resolveCartId(false);
  if (!id) return { id: null, lines: [], count: 0, subtotal: 0, deliveryDaysMin: null, deliveryDaysMax: null };
  const items = await db.cartItem.findMany({
    where: { cartId: id },
    include: { product: { select: { ...cardSelect, status: true } } },
    orderBy: { id: "asc" },
  });
  const lines: CartLine[] = items.map((it) => {
    const card = toCard(it.product, locale);
    const orderable = it.product.status === "ACTIVE" && card.price !== null && card.availability !== "OUT_OF_STOCK";
    return { id: it.id, productId: it.productId, quantity: it.quantity, product: card, orderable, lineTotal: orderable ? round3((card.price ?? 0) * it.quantity) : 0 };
  });
  const ok = lines.filter((l) => l.orderable);
  return {
    id,
    lines,
    count: ok.reduce((s, l) => s + l.quantity, 0),
    subtotal: round3(ok.reduce((s, l) => s + l.lineTotal, 0)),
    deliveryDaysMin: ok.length ? Math.max(...ok.map((l) => l.product.deliveryDaysMin ?? 1)) : null,
    deliveryDaysMax: ok.length ? Math.max(...ok.map((l) => l.product.deliveryDaysMax ?? 3)) : null,
  };
});

export async function cartCount(): Promise<number> {
  const id = await resolveCartId(false);
  if (!id) return 0;
  const agg = await db.cartItem.aggregate({ where: { cartId: id }, _sum: { quantity: true } });
  return agg._sum.quantity ?? 0;
}
