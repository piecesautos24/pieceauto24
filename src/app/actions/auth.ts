"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { mergeGuestCart } from "@/lib/cart";
import { rateLimit } from "@/lib/rate-limit";

// Hash of a random throwaway string: used so unknown e-mails cost the same time as known ones.
const DUMMY_HASH = "$2b$12$6DDHPzMyNBGM5pmtU4KDVuoO8jkzBDXBcqsq.DBUOAuDT0t6/SFC6";

export type AuthState = { error?: "invalidCredentials" | "emailTaken" | "passwordMismatch" | "weakPassword" | "tooManyAttempts" | "invalid" } | undefined;

function safeNext(v: FormDataEntryValue | null, fallback: string) {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : fallback;
}

async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? "local";
}

export async function loginAction(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!rateLimit(`login:${await clientIp()}:${email}`, 8, 10 * 60_000)) return { error: "tooManyAttempts" };
  const user = await db.user.findUnique({ where: { email } });
  // Constant-ish work even when the user does not exist
  const ok = user ? await verifyPassword(password, user.passwordHash) : await verifyPassword(password, DUMMY_HASH);
  if (!user || !ok || !user.isActive) return { error: "invalidCredentials" };
  await createSession(user.id);
  await mergeGuestCart(user.id);
  redirect(safeNext(form.get("next"), user.role === "ADMIN" ? "/admin" : "/account"));
}

const registerSchema = z.object({
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  email: z.string().trim().toLowerCase().email().max(160),
  phone: z.string().trim().max(30).optional(),
  password: z.string().min(8).max(200),
  confirm: z.string(),
});

export async function registerAction(_: AuthState, form: FormData): Promise<AuthState> {
  if (!rateLimit(`register:${await clientIp()}`, 10, 60 * 60_000)) return { error: "tooManyAttempts" };
  const parsed = registerSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const pw = parsed.error.issues.some((i) => i.path[0] === "password");
    return { error: pw ? "weakPassword" : "invalid" };
  }
  const d = parsed.data;
  if (d.password !== d.confirm) return { error: "passwordMismatch" };
  if (await db.user.findUnique({ where: { email: d.email } })) return { error: "emailTaken" };
  const user = await db.user.create({
    data: { email: d.email, firstName: d.firstName, lastName: d.lastName, phone: d.phone || null, passwordHash: await hashPassword(d.password) },
  });
  await createSession(user.id);
  await mergeGuestCart(user.id);
  redirect(safeNext(form.get("next"), "/account"));
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}
