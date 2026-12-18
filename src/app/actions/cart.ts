"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { MAX_QTY, resolveCartId } from "@/lib/cart";
import { visibleWhere } from "@/lib/catalog/queries";

const qtySchema = z.coerce.number().int().min(1).max(MAX_QTY);

export async function addToCart(productId: string, quantity = 1): Promise<{ ok: boolean; error?: string }> {
  const qty = qtySchema.safeParse(quantity);
  if (!qty.success) return { ok: false, error: "qty" };
  const product = await db.product.findFirst({ where: { id: productId, ...visibleWhere }, select: { id: true, availability: true } });
  if (!product || product.availability === "OUT_OF_STOCK") return { ok: false, error: "unavailable" };
  const cartId = (await resolveCartId(true))!;
  const existing = await db.cartItem.findUnique({ where: { cartId_productId: { cartId, productId } } });
  await db.cartItem.upsert({
    where: { cartId_productId: { cartId, productId } },
    create: { cartId, productId, quantity: qty.data },
    update: { quantity: Math.min(MAX_QTY, (existing?.quantity ?? 0) + qty.data) },
  });
  await db.cart.update({ where: { id: cartId }, data: { updatedAt: new Date() } });
  revalidatePath("/", "layout");
  return { ok: true };
}

async function ownLine(lineId: string) {
  const cartId = await resolveCartId(false);
  if (!cartId) return null;
  return db.cartItem.findFirst({ where: { id: lineId, cartId } });
}

export async function updateCartQty(lineId: string, quantity: number) {
  const line = await ownLine(lineId);
  if (!line) return;
  const qty = qtySchema.safeParse(quantity);
  if (!qty.success) return;
  await db.cartItem.update({ where: { id: line.id }, data: { quantity: qty.data } });
  revalidatePath("/", "layout");
}

export async function removeCartLine(lineId: string) {
  const line = await ownLine(lineId);
  if (!line) return;
  await db.cartItem.delete({ where: { id: line.id } });
  revalidatePath("/", "layout");
}
