"use server";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { getLocale } from "@/lib/i18n/server";
import { placeOrder, type PlaceOrderResult } from "@/lib/orders/service";
import { rateLimit } from "@/lib/rate-limit";
import { resolveCartId } from "@/lib/cart";

export async function placeOrderAction(input: unknown): Promise<PlaceOrderResult> {
  const cartId = await resolveCartId(false);
  if (!rateLimit(`order:${cartId ?? "none"}`, 5, 10 * 60_000)) return { ok: false, error: "invalid" };
  const user = await getCurrentUser();
  const r = await placeOrder(input, user?.id ?? null, await getLocale());
  revalidatePath("/", "layout");
  return r;
}
