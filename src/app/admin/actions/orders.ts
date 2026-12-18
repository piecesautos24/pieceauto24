"use server";
import { revalidatePath } from "next/cache";
import { Prisma, type OrderStatus, type VerificationStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { assertAdmin } from "@/lib/auth";
import { num } from "@/lib/money";
import { changeOrderStatus } from "@/lib/orders/service";
import { recommendedOffer } from "@/lib/sourcing/service";
import { liveCheckOffers } from "@/lib/suppliers/sync";
import { repriceProduct } from "@/lib/pricing/service";

export type OrderActionState = { ok?: boolean; error?: string } | undefined;

const STATUSES: OrderStatus[] = ["PENDING", "CONFIRMED", "PROCESSING", "ORDERED_FROM_SUPPLIER", "READY_FOR_DELIVERY", "SHIPPED", "DELIVERED", "CANCELLED"];

function refresh(orderId: string) {
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/orders");
}

export async function updateOrderStatus(_: OrderActionState, form: FormData): Promise<OrderActionState> {
  const admin = await assertAdmin();
  const orderId = String(form.get("orderId"));
  const status = String(form.get("status")) as OrderStatus;
  if (!STATUSES.includes(status)) return { error: "invalid" };
  try {
    await changeOrderStatus(orderId, status, admin.id, String(form.get("note") ?? "").slice(0, 500));
  } catch (e) {
    return { error: (e as Error).message };
  }
  refresh(orderId);
  return { ok: true };
}

async function editableItem(itemId: string) {
  const item = await db.orderItem.findUniqueOrThrow({ where: { id: itemId }, include: { order: { select: { status: true } } } });
  if (["SHIPPED", "DELIVERED", "CANCELLED"].includes(item.order.status)) throw new Error("ORDER_LOCKED");
  return item;
}

export async function selectSupplierOffer(itemId: string, offerId: string) {
  await assertAdmin();
  const item = await editableItem(itemId);
  const offer = await db.supplierOffer.findFirstOrThrow({ where: { id: offerId, productId: item.productId ?? "__" } });
  await db.orderItem.update({
    where: { id: itemId },
    data: { offerId: offer.id, supplierId: offer.supplierId, unitCost: offer.purchasePrice, supplierSelection: "MANUAL", verificationStatus: "UNVERIFIED", verifiedAt: null, verificationNote: null },
  });
  refresh(item.orderId);
}

export async function autoSelectSupplier(itemId: string) {
  await assertAdmin();
  const item = await editableItem(itemId);
  if (!item.productId) return;
  const offer = await recommendedOffer(item.productId, item.quantity);
  await db.orderItem.update({
    where: { id: itemId },
    data: offer
      ? { offerId: offer.id, supplierId: offer.supplierId, unitCost: new Prisma.Decimal(offer.purchasePrice.toFixed(3)), supplierSelection: "AUTO", verificationStatus: "UNVERIFIED", verifiedAt: null }
      : { offerId: null, supplierId: null, unitCost: null, supplierSelection: null, verificationStatus: "UNVERIFIED" },
  });
  refresh(item.orderId);
}

/**
 * Stock verification before confirmation. Uses the connector's live availability check when the supplier
 * supports it; otherwise returns "manual" and the admin confirms after contacting the supplier.
 */
export async function verifyItemStock(itemId: string): Promise<{ result: "confirmed" | "unavailable" | "manual" | "no_offer"; stock?: number }> {
  await assertAdmin();
  const item = await editableItem(itemId);
  if (!item.offerId) return { result: "no_offer" };
  const live = await liveCheckOffers([item.offerId]);
  const r = live[item.offerId];
  if (!r) return { result: "manual" };
  const ok = r.stockQty >= item.quantity;
  const offer = await db.supplierOffer.findUniqueOrThrow({ where: { id: item.offerId } });
  await db.orderItem.update({
    where: { id: itemId },
    data: {
      verificationStatus: ok ? "CONFIRMED" : "UNAVAILABLE",
      verifiedAt: new Date(),
      unitCost: offer.purchasePrice, // purchase price may have changed
      verificationNote: `Live check: stock ${r.stockQty}${r.purchasePrice ? `, price ${r.purchasePrice}` : ""}`,
    },
  });
  if (item.productId) await repriceProduct(item.productId);
  refresh(item.orderId);
  return { result: ok ? "confirmed" : "unavailable", stock: r.stockQty };
}

export async function markItemVerification(itemId: string, status: VerificationStatus) {
  const admin = await assertAdmin();
  const item = await editableItem(itemId);
  if (status === "CONFIRMED" && !item.offerId) throw new Error("NO_SUPPLIER");
  await db.orderItem.update({ where: { id: itemId }, data: { verificationStatus: status, verifiedAt: new Date(), verificationNote: `Manual (${admin.email})` } });
  refresh(item.orderId);
}

export async function markPaymentPaid(paymentId: string) {
  await assertAdmin();
  const p = await db.payment.update({ where: { id: paymentId }, data: { status: "PAID" } });
  refresh(p.orderId);
}

export async function refundPayment(_: OrderActionState, form: FormData): Promise<OrderActionState> {
  const admin = await assertAdmin();
  const paymentId = String(form.get("paymentId"));
  const amount = Number(form.get("amount"));
  const p = await db.payment.findUniqueOrThrow({ where: { id: paymentId } });
  const max = num(p.amount) - num(p.refundedAmount);
  if (!(amount > 0) || amount > max + 0.0005) return { error: `0 < amount ≤ ${max.toFixed(3)}` };
  const refunded = num(p.refundedAmount) + amount;
  await db.payment.update({
    where: { id: paymentId },
    data: {
      refundedAmount: new Prisma.Decimal(refunded.toFixed(3)),
      status: refunded >= num(p.amount) - 0.0005 ? "REFUNDED" : "PARTIALLY_REFUNDED",
      note: `${p.note ? p.note + "\n" : ""}Refund ${amount.toFixed(3)} DT by ${admin.email} (${new Date().toISOString()})`,
    },
  });
  refresh(p.orderId);
  return { ok: true };
}

export async function saveInternalNote(form: FormData) {
  await assertAdmin();
  const orderId = String(form.get("orderId"));
  await db.order.update({ where: { id: orderId }, data: { internalNote: String(form.get("internalNote") ?? "").slice(0, 5000) || null } });
  refresh(orderId);
}
