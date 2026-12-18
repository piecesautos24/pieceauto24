"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { destroySession, hashPassword, requireUser, verifyPassword } from "@/lib/auth";
import { resolveCartId } from "@/lib/cart";
import { visibleWhere } from "@/lib/catalog/queries";

export type FormState = { ok?: boolean; error?: string } | undefined;

const profileSchema = z.object({
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  phone: z.string().trim().max(30).optional(),
});

export async function updateProfile(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const p = profileSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "invalid" };
  await db.user.update({ where: { id: user.id }, data: { ...p.data, phone: p.data.phone || null } });
  revalidatePath("/account", "layout");
  return { ok: true };
}

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const current = String(form.get("current") ?? "");
  const next = String(form.get("password") ?? "");
  if (next.length < 8) return { error: "weakPassword" };
  const u = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  if (!(await verifyPassword(current, u.passwordHash))) return { error: "wrongPassword" };
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(next) } });
  return { ok: true };
}

const addressSchema = z.object({
  label: z.string().trim().max(40).optional(),
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(6).max(30),
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2).max(80),
  governorate: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().max(10).optional(),
});

export async function addAddress(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const p = addressSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "invalid" };
  const count = await db.address.count({ where: { userId: user.id } });
  if (count >= 10) return { error: "invalid" };
  await db.address.create({ data: { ...p.data, label: p.data.label || null, line2: p.data.line2 || null, postalCode: p.data.postalCode || null, userId: user.id, isDefault: count === 0 } });
  revalidatePath("/account/addresses");
  return { ok: true };
}

export async function deleteAddress(id: string) {
  const user = await requireUser();
  await db.address.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/account/addresses");
}

export async function setDefaultAddress(id: string) {
  const user = await requireUser();
  const a = await db.address.findFirst({ where: { id, userId: user.id } });
  if (!a) return;
  await db.$transaction([
    db.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } }),
    db.address.update({ where: { id }, data: { isDefault: true } }),
  ]);
  revalidatePath("/account/addresses");
}

/** Add every still-available product of a past order back to the cart. */
export async function reorder(orderNumber: string) {
  const user = await requireUser();
  const order = await db.order.findFirst({ where: { number: orderNumber, userId: user.id }, include: { items: true } });
  if (!order) return;
  const cartId = (await resolveCartId(true))!;
  for (const it of order.items) {
    if (!it.productId) continue;
    const ok = await db.product.findFirst({ where: { id: it.productId, ...visibleWhere, availability: { not: "OUT_OF_STOCK" } }, select: { id: true } });
    if (!ok) continue;
    await db.cartItem.upsert({
      where: { cartId_productId: { cartId, productId: it.productId } },
      create: { cartId, productId: it.productId, quantity: Math.min(50, it.quantity) },
      update: { quantity: { increment: it.quantity } },
    });
  }
  revalidatePath("/", "layout");
  redirect("/cart");
}

export async function deactivateAccount() {
  const user = await requireUser();
  if (user.role === "ADMIN") return;
  await db.user.update({ where: { id: user.id }, data: { isActive: false } });
  await db.session.deleteMany({ where: { userId: user.id } });
  await destroySession();
  redirect("/");
}
