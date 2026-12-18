"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { LOCALE_COOKIE, isLocale } from "@/lib/i18n/config";
import { VEHICLE_COOKIE } from "@/lib/catalog/queries";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

const YEAR = 60 * 60 * 24 * 365;

export async function setLocale(locale: string) {
  if (!isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", maxAge: YEAR, sameSite: "lax" });
  const user = await getCurrentUser();
  if (user) await db.user.update({ where: { id: user.id }, data: { locale } });
  revalidatePath("/", "layout");
}

export async function selectVehicle(engineId: string, next?: string) {
  const engine = await db.engine.findUnique({ where: { id: engineId }, select: { id: true } });
  if (!engine) return;
  (await cookies()).set(VEHICLE_COOKIE, engine.id, { path: "/", maxAge: YEAR, sameSite: "lax" });
  revalidatePath("/", "layout");
  redirect(next && next.startsWith("/") && !next.startsWith("//") ? next : `/vehicle/${engine.id}`);
}

export async function clearVehicle() {
  (await cookies()).delete(VEHICLE_COOKIE);
  revalidatePath("/", "layout");
}
