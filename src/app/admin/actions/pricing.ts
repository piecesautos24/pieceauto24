"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { assertAdmin } from "@/lib/auth";
import { repriceAll } from "@/lib/pricing/service";

const optDec = z.preprocess((v) => (v === "" || v === null || v === undefined ? null : Number(v)), z.number().min(0).max(1_000_000).nullable());

const schema = z.object({
  name: z.string().trim().min(1).max(80),
  scope: z.enum(["GLOBAL", "CATEGORY", "BRAND", "PRODUCT"]),
  categoryId: z.string().optional(),
  partBrandId: z.string().optional(),
  productId: z.string().optional(),
  markupPercent: z.coerce.number().min(-50).max(1000),
  fixedMarkup: z.coerce.number().min(0).max(1_000_000),
  minMarginPercent: optDec.refine((v) => v === null || v < 100, "must be < 100"),
  minProfitAmount: optDec,
  roundTo: optDec,
});

const D = (v: number) => new Prisma.Decimal(v.toFixed(3));

export async function saveRule(form: FormData) {
  await assertAdmin();
  const id = String(form.get("id") ?? "") || null;
  const p = schema.safeParse(Object.fromEntries(form));
  if (!p.success) throw new Error(p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(" · "));
  const v = p.data;
  const data = {
    name: v.name,
    scope: v.scope,
    categoryId: v.scope === "CATEGORY" ? v.categoryId || null : null,
    partBrandId: v.scope === "BRAND" ? v.partBrandId || null : null,
    productId: v.scope === "PRODUCT" ? v.productId || null : null,
    markupPercent: new Prisma.Decimal(v.markupPercent.toFixed(2)),
    fixedMarkup: D(v.fixedMarkup),
    minMarginPercent: v.minMarginPercent === null ? null : new Prisma.Decimal(v.minMarginPercent.toFixed(2)),
    minProfitAmount: v.minProfitAmount === null ? null : D(v.minProfitAmount),
    roundTo: v.roundTo === null ? null : D(v.roundTo),
    isActive: form.get("isActive") !== "off",
  };
  if ((data.scope === "CATEGORY" && !data.categoryId) || (data.scope === "BRAND" && !data.partBrandId) || (data.scope === "PRODUCT" && !data.productId)) throw new Error("target required");
  if (id) await db.pricingRule.update({ where: { id }, data });
  else await db.pricingRule.create({ data });
  await repriceAll();
  revalidatePath("/admin/pricing");
  revalidatePath("/", "layout");
}

export async function toggleRule(id: string) {
  await assertAdmin();
  const r = await db.pricingRule.findUniqueOrThrow({ where: { id } });
  await db.pricingRule.update({ where: { id }, data: { isActive: !r.isActive } });
  await repriceAll();
  revalidatePath("/admin/pricing");
}

export async function deleteRule(id: string) {
  await assertAdmin();
  await db.pricingRule.delete({ where: { id } });
  await repriceAll();
  revalidatePath("/admin/pricing");
}

export async function recomputeAllPrices() {
  await assertAdmin();
  const n = await repriceAll();
  revalidatePath("/", "layout");
  return n;
}
