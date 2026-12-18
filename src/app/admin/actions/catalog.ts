"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { assertAdmin } from "@/lib/auth";
import { slugify } from "@/lib/refs";

function parse<T extends z.ZodTypeAny>(schema: T, form: FormData): z.infer<T> {
  const p = schema.safeParse(Object.fromEntries(form));
  if (!p.success) throw new Error(p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(" · "));
  return p.data;
}
const name = z.string().trim().min(1).max(120);
const optInt = z.preprocess((v) => (v === "" || v === undefined ? null : Number(v)), z.number().int().min(0).max(100000).nullable());
const year = z.coerce.number().int().min(1950).max(2100);
const optYear = z.preprocess((v) => (v === "" || v === undefined ? null : Number(v)), z.number().int().min(1950).max(2100).nullable());
const done = () => {
  revalidatePath("/admin/catalog");
  revalidatePath("/", "layout");
};

// ── Categories ──
const categorySchema = z.object({
  nameFr: name, nameAr: name, nameEn: name,
  slug: z.string().trim().max(120).optional(),
  parentId: z.string().optional(),
  icon: z.string().trim().max(40).optional(),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
});
export async function saveCategory(form: FormData) {
  await assertAdmin();
  const id = String(form.get("id") ?? "") || null;
  const v = parse(categorySchema, form);
  const parentId = v.parentId || null;
  if (id && parentId) {
    // Prevent cycles: the new parent must not be the category itself or one of its descendants.
    let cur: string | null = parentId;
    while (cur) {
      if (cur === id) throw new Error("Cycle");
      cur = (await db.category.findUnique({ where: { id: cur }, select: { parentId: true } }))?.parentId ?? null;
    }
  }
  const data = { nameFr: v.nameFr, nameAr: v.nameAr, nameEn: v.nameEn, slug: slugify(v.slug || v.nameFr), parentId, icon: v.icon || null, sortOrder: v.sortOrder };
  if (id) await db.category.update({ where: { id }, data });
  else await db.category.create({ data });
  done();
}
export async function toggleCategory(id: string) {
  await assertAdmin();
  const c = await db.category.findUniqueOrThrow({ where: { id } });
  await db.category.update({ where: { id }, data: { isActive: !c.isActive } });
  done();
}
export async function deleteCategory(id: string) {
  await assertAdmin();
  const n = await db.product.count({ where: { category: { OR: [{ id }, { parentId: id }] } } });
  if (n > 0) throw new Error(`Catégorie utilisée par ${n} produit(s) — désactivez-la plutôt.`);
  await db.category.delete({ where: { id } });
  done();
}

// ── Part brands ──
export async function savePartBrand(form: FormData) {
  await assertAdmin();
  const id = String(form.get("id") ?? "") || null;
  const v = parse(z.object({ name }), form);
  const data = { name: v.name, slug: slugify(v.name) };
  if (id) await db.partBrand.update({ where: { id }, data });
  else await db.partBrand.create({ data });
  done();
}
export async function togglePartBrand(id: string) {
  await assertAdmin();
  const b = await db.partBrand.findUniqueOrThrow({ where: { id } });
  await db.partBrand.update({ where: { id }, data: { isActive: !b.isActive } });
  done();
}

// ── Vehicles ──
export async function saveVehicleBrand(form: FormData) {
  await assertAdmin();
  const id = String(form.get("id") ?? "") || null;
  const v = parse(z.object({ name, sortOrder: z.coerce.number().int().min(0).max(9999).default(0) }), form);
  const data = { name: v.name, slug: slugify(v.name), sortOrder: v.sortOrder, isPopular: form.get("isPopular") === "on" };
  if (id) await db.vehicleBrand.update({ where: { id }, data });
  else await db.vehicleBrand.create({ data });
  done();
}
export async function saveVehicleModel(form: FormData) {
  await assertAdmin();
  const id = String(form.get("id") ?? "") || null;
  const v = parse(z.object({ brandId: z.string().min(1), name, series: z.string().trim().max(80).optional(), yearFrom: year, yearTo: optYear }), form);
  if (v.yearTo !== null && v.yearTo < v.yearFrom) throw new Error("yearTo < yearFrom");
  const data = { brandId: v.brandId, name: v.name, slug: slugify(v.name), series: v.series || null, yearFrom: v.yearFrom, yearTo: v.yearTo };
  if (id) await db.vehicleModel.update({ where: { id }, data });
  else await db.vehicleModel.create({ data });
  done();
}
export async function saveEngine(form: FormData) {
  await assertAdmin();
  const id = String(form.get("id") ?? "") || null;
  const v = parse(z.object({
    modelId: z.string().min(1), name, engineCode: z.string().trim().max(40).optional(),
    fuel: z.enum(["PETROL", "DIESEL", "HYBRID", "ELECTRIC", "LPG"]),
    powerHp: optInt, displacementCc: optInt, yearFrom: year, yearTo: optYear,
  }), form);
  if (v.yearTo !== null && v.yearTo < v.yearFrom) throw new Error("yearTo < yearFrom");
  const data = { ...v, engineCode: v.engineCode || null };
  if (id) await db.engine.update({ where: { id }, data });
  else await db.engine.create({ data });
  done();
}
export async function deleteVehicleEntity(kind: "brand" | "model" | "engine", id: string) {
  await assertAdmin();
  const compat = await db.productCompatibility.count({
    where: kind === "engine" ? { engineId: id } : kind === "model" ? { engine: { modelId: id } } : { engine: { model: { brandId: id } } },
  });
  if (compat > 0) throw new Error(`Utilisé par ${compat} compatibilité(s) produit — supprimez-les d'abord.`);
  if (kind === "engine") await db.engine.delete({ where: { id } });
  else if (kind === "model") await db.vehicleModel.delete({ where: { id } });
  else await db.vehicleBrand.delete({ where: { id } });
  done();
}
