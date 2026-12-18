"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { assertAdmin } from "@/lib/auth";
import { saveSetting } from "@/lib/settings";
import { repriceAll } from "@/lib/pricing/service";

const txt = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);
const D = (v: number) => new Prisma.Decimal(v.toFixed(3));

export async function savePaymentMethod(form: FormData) {
  await assertAdmin();
  const v = z.object({
    id: z.string().min(1),
    nameFr: z.string().trim().min(1).max(80), nameAr: z.string().trim().min(1).max(80), nameEn: z.string().trim().min(1).max(80),
    instructionsFr: txt(1000), instructionsAr: txt(1000), instructionsEn: txt(1000),
    sortOrder: z.coerce.number().int().min(0).max(999),
  }).parse(Object.fromEntries(form));
  const { id, ...data } = v;
  await db.paymentMethod.update({ where: { id }, data: { ...data, isActive: form.get("isActive") === "on" } });
  revalidatePath("/admin/settings");
  revalidatePath("/checkout");
}

export async function saveDeliveryMethod(form: FormData) {
  await assertAdmin();
  const v = z.object({
    id: z.string().min(1),
    nameFr: z.string().trim().min(1).max(80), nameAr: z.string().trim().min(1).max(80), nameEn: z.string().trim().min(1).max(80),
    price: z.coerce.number().min(0).max(10000),
    freeAbove: z.preprocess((x) => (x === "" ? null : Number(x)), z.number().min(0).max(1_000_000).nullable()),
    extraDaysMin: z.coerce.number().int().min(0).max(60),
    extraDaysMax: z.coerce.number().int().min(0).max(60),
    sortOrder: z.coerce.number().int().min(0).max(999),
  }).refine((x) => x.extraDaysMax >= x.extraDaysMin, "max < min").parse(Object.fromEntries(form));
  await db.deliveryMethod.update({
    where: { id: v.id },
    data: { nameFr: v.nameFr, nameAr: v.nameAr, nameEn: v.nameEn, price: D(v.price), freeAbove: v.freeAbove === null ? null : D(v.freeAbove), extraDaysMin: v.extraDaysMin, extraDaysMax: v.extraDaysMax, sortOrder: v.sortOrder, isActive: form.get("isActive") === "on" },
  });
  revalidatePath("/admin/settings");
  revalidatePath("/", "layout");
}

const w = z.coerce.number().min(0).max(100);
export async function saveSourcingSettings(form: FormData) {
  await assertAdmin();
  const v = z.object({
    price: w, stock: w, delivery: w, reliability: w, freshness: w,
    staleAfterHours: z.coerce.number().int().min(1).max(24 * 30),
    limitedStockThreshold: z.coerce.number().int().min(1).max(1000),
  }).parse(Object.fromEntries(form));
  if (v.price + v.stock + v.delivery + v.reliability + v.freshness <= 0) throw new Error("weights = 0");
  await saveSetting("selectionWeights", { price: v.price, stock: v.stock, delivery: v.delivery, reliability: v.reliability, freshness: v.freshness });
  await saveSetting("staleAfterHours", v.staleAfterHours);
  await saveSetting("limitedStockThreshold", v.limitedStockThreshold);
  // Availability & reference offers depend on these settings.
  await repriceAll();
  revalidatePath("/admin", "layout");
  revalidatePath("/", "layout");
}

export async function saveStoreSettings(form: FormData) {
  await assertAdmin();
  const v = z.object({ phone: z.string().trim().min(3).max(40), email: z.string().trim().email().max(120), address: z.string().trim().min(2).max(200) }).parse(Object.fromEntries(form));
  await saveSetting("store", v);
  revalidatePath("/", "layout");
}

export async function setDemoMode(on: boolean) {
  await assertAdmin();
  await db.setting.upsert({ where: { key: "demoMode" }, create: { key: "demoMode", value: on }, update: { value: on } });
  revalidatePath("/", "layout");
}

export async function toggleCustomerActive(userId: string) {
  const admin = await assertAdmin();
  if (admin.id === userId) throw new Error("Cannot deactivate yourself");
  const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
  await db.$transaction([
    db.user.update({ where: { id: userId }, data: { isActive: !u.isActive } }),
    ...(u.isActive ? [db.session.deleteMany({ where: { userId } })] : []),
  ]);
  revalidatePath("/admin/customers");
}
