"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma, type ProductStatus, type ReferenceType, type CompatibilitySource } from "@prisma/client";
import { db } from "@/lib/db";
import { assertAdmin } from "@/lib/auth";
import { normalizeRef, slugify } from "@/lib/refs";
import { repriceProduct } from "@/lib/pricing/service";

export type ActionState = { ok?: boolean; error?: string } | undefined;

const dec = (v: string | undefined) => (v && v.trim() !== "" && Number(v) >= 0 ? new Prisma.Decimal(Number(v).toFixed(3)) : null);
const date = (v: string | undefined) => (v ? new Date(v) : null);

const schema = z.object({
  nameFr: z.string().trim().min(2).max(200),
  nameAr: z.string().trim().max(200).optional(),
  nameEn: z.string().trim().max(200).optional(),
  descriptionFr: z.string().max(5000).optional(),
  descriptionAr: z.string().max(5000).optional(),
  descriptionEn: z.string().max(5000).optional(),
  categoryId: z.string().optional(),
  partBrandId: z.string().optional(),
  condition: z.enum(["NEW", "USED", "REFURBISHED"]),
  status: z.enum(["ACTIVE", "HIDDEN", "PENDING_REVIEW"]),
  images: z.string().max(5000).optional(),
  specs: z.string().max(5000).optional(),
  priceOverride: z.string().optional(),
  promoPrice: z.string().optional(),
  promoStartsAt: z.string().optional(),
  promoEndsAt: z.string().optional(),
});

export async function updateProduct(_: ActionState, form: FormData): Promise<ActionState> {
  await assertAdmin();
  const id = String(form.get("id"));
  const p = schema.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(" · ") };
  const v = p.data;
  const images = (v.images ?? "").split("\n").map((l) => l.trim()).filter((l) => /^https?:\/\/|^\//.test(l)).slice(0, 10);
  const specs = (v.specs ?? "").split("\n").map((l) => l.split("=")).filter((x) => x.length >= 2 && x[0].trim()).map(([k, ...rest]) => ({ key: k.trim(), value: rest.join("=").trim() }));
  await db.$transaction([
    db.productImage.deleteMany({ where: { productId: id } }),
    db.product.update({
      where: { id },
      data: {
        nameFr: v.nameFr,
        nameAr: v.nameAr || null,
        nameEn: v.nameEn || null,
        descriptionFr: v.descriptionFr || null,
        descriptionAr: v.descriptionAr || null,
        descriptionEn: v.descriptionEn || null,
        categoryId: v.categoryId || null,
        partBrandId: v.partBrandId || null,
        condition: v.condition,
        status: v.status,
        isFeatured: form.get("isFeatured") === "on",
        specs,
        priceOverride: dec(v.priceOverride),
        promoPrice: dec(v.promoPrice),
        promoStartsAt: date(v.promoStartsAt),
        promoEndsAt: date(v.promoEndsAt),
        images: { create: images.map((url, i) => ({ url, sortOrder: i })) },
      },
    }),
  ]);
  await repriceProduct(id);
  revalidatePath(`/admin/products/${id}`);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function createProduct(form: FormData) {
  await assertAdmin();
  const name = String(form.get("nameFr") ?? "").trim();
  const mpn = String(form.get("mpn") ?? "").trim();
  if (name.length < 2) return;
  const base = slugify(`${name} ${mpn}`) || "piece";
  let slug = base;
  for (let i = 2; await db.product.findUnique({ where: { slug } }); i++) slug = `${base}-${i}`;
  const p = await db.product.create({
    data: {
      slug, nameFr: name, status: "HIDDEN",
      references: mpn ? { create: { type: "MANUFACTURER", value: mpn, normalized: normalizeRef(mpn) } } : undefined,
    },
  });
  redirect(`/admin/products/${p.id}`);
}

export async function setProductStatus(id: string, status: ProductStatus) {
  await assertAdmin();
  await db.product.update({ where: { id }, data: { status } });
  revalidatePath("/admin/products");
  revalidatePath(`/admin/products/${id}`);
  revalidatePath("/", "layout");
}

export async function recomputePrice(id: string) {
  await assertAdmin();
  await repriceProduct(id);
  revalidatePath(`/admin/products/${id}`);
}

export async function addReference(form: FormData) {
  await assertAdmin();
  const productId = String(form.get("productId"));
  const type = String(form.get("type")) as ReferenceType;
  const value = String(form.get("value") ?? "").trim();
  if (!value || !["OEM", "MANUFACTURER", "EAN", "INTERNAL"].includes(type)) return;
  await db.productReference.upsert({
    where: { productId_type_normalized: { productId, type, normalized: normalizeRef(value) } },
    create: { productId, type, value, normalized: normalizeRef(value), brandLabel: String(form.get("brandLabel") ?? "") || null },
    update: { value },
  });
  revalidatePath(`/admin/products/${productId}`);
}

export async function deleteReference(id: string) {
  await assertAdmin();
  const r = await db.productReference.delete({ where: { id } });
  revalidatePath(`/admin/products/${r.productId}`);
}

export async function addCompatibility(form: FormData) {
  await assertAdmin();
  const productId = String(form.get("productId"));
  const engineId = String(form.get("engineId"));
  const source = String(form.get("source") ?? "MANUAL_VERIFIED") as CompatibilitySource;
  if (!engineId) return;
  const verified = source !== "SUPPLIER_DATA";
  await db.productCompatibility.upsert({
    where: { productId_engineId: { productId, engineId } },
    create: { productId, engineId, source, verified },
    update: { source, verified },
  });
  revalidatePath(`/admin/products/${productId}`);
}

export async function verifyCompatibility(id: string) {
  await assertAdmin();
  const c = await db.productCompatibility.update({ where: { id }, data: { verified: true, source: "MANUAL_VERIFIED" } });
  revalidatePath(`/admin/products/${c.productId}`);
}

export async function deleteCompatibility(id: string) {
  await assertAdmin();
  const c = await db.productCompatibility.delete({ where: { id } });
  revalidatePath(`/admin/products/${c.productId}`);
}

/** Manually attach a supplier offer (by supplier SKU) to this product — e.g. to merge a PENDING_REVIEW duplicate. */
export async function attachOffer(_: ActionState, form: FormData): Promise<ActionState> {
  await assertAdmin();
  const productId = String(form.get("productId"));
  const sku = String(form.get("sku") ?? "").trim();
  const offer = await db.supplierOffer.findFirst({ where: { supplierSku: sku } });
  if (!offer) return { error: `SKU "${sku}" ?` };
  const previous = offer.productId;
  await db.supplierOffer.update({ where: { id: offer.id }, data: { productId, matchMethod: "MANUAL" } });
  await repriceProduct(productId);
  if (previous && previous !== productId) {
    const prev = await db.product.findUnique({ where: { id: previous }, include: { _count: { select: { offers: true, orderItems: true } } } });
    if (prev && prev.status === "PENDING_REVIEW" && prev._count.offers === 0 && prev._count.orderItems === 0) await db.product.delete({ where: { id: previous } });
    else if (prev) await repriceProduct(previous);
  }
  revalidatePath(`/admin/products/${productId}`);
  return { ok: true };
}
