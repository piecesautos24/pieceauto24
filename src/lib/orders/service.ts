import "server-only";
import { Prisma, type OrderStatus } from "@prisma/client";
import { z } from "zod";
import { db } from "../db";
import { round3 } from "../money";
import { deliveryFee } from "../delivery";
import { getCart } from "../cart";
import { recommendedOffer } from "../sourcing/service";
import type { Locale } from "../i18n/config";

const D = (v: number) => new Prisma.Decimal(v.toFixed(3));

export const checkoutSchema = z.object({
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  email: z.string().trim().toLowerCase().email().max(160),
  phone: z.string().trim().min(6).max(30),
  shipFullName: z.string().trim().min(2).max(120),
  shipPhone: z.string().trim().min(6).max(30),
  shipLine1: z.string().trim().min(3).max(200),
  shipLine2: z.string().trim().max(200).optional().or(z.literal("")),
  shipCity: z.string().trim().min(2).max(80),
  shipGovernorate: z.string().trim().min(2).max(80),
  shipPostalCode: z.string().trim().max(10).optional().or(z.literal("")),
  saveAddress: z.boolean().optional(),
  deliveryMethodId: z.string().min(1),
  paymentMethodId: z.string().min(1),
  note: z.string().trim().max(1000).optional().or(z.literal("")),
});
export type CheckoutInput = z.infer<typeof checkoutSchema>;

export type PlaceOrderResult = { ok: true; number: string } | { ok: false; error: "cartEmpty" | "invalid" | "unavailable" | "payment" | "delivery" };

function newOrderNumber() {
  const dt = new Date();
  const ymd = `${dt.getFullYear() % 100}${String(dt.getMonth() + 1).padStart(2, "0")}${String(dt.getDate()).padStart(2, "0")}`;
  return `PA24-${ymd}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
}

/** Create an order from the visitor's cart. Prices and availability are re-read from the database. */
export async function placeOrder(raw: unknown, userId: string | null, locale: Locale): Promise<PlaceOrderResult> {
  const parsed = checkoutSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const input = parsed.data;
  const cart = await getCart(locale);
  if (!cart.id || !cart.lines.length) return { ok: false, error: "cartEmpty" };
  if (cart.lines.some((l) => !l.orderable)) {
    await db.cartItem.deleteMany({ where: { id: { in: cart.lines.filter((l) => !l.orderable).map((l) => l.id) } } });
    return { ok: false, error: "unavailable" };
  }
  const [delivery, payment] = await Promise.all([
    db.deliveryMethod.findFirst({ where: { id: input.deliveryMethodId, isActive: true } }),
    db.paymentMethod.findFirst({ where: { id: input.paymentMethodId, isActive: true } }),
  ]);
  if (!delivery) return { ok: false, error: "delivery" };
  if (!payment) return { ok: false, error: "payment" };

  // Pre-select the recommended supplier for each line (admin can change it; stock is verified before confirmation)
  const items: Prisma.OrderItemCreateWithoutOrderInput[] = [];
  for (const l of cart.lines) {
    const offer = await recommendedOffer(l.productId, l.quantity);
    items.push({
      product: { connect: { id: l.productId } },
      productName: l.product.name,
      productRef: l.product.oemRef ?? l.product.mpn,
      quantity: l.quantity,
      unitPrice: D(l.product.price!),
      ...(offer
        ? { supplier: { connect: { id: offer.supplierId } }, offer: { connect: { id: offer.id } }, unitCost: D(offer.purchasePrice), supplierSelection: "AUTO" }
        : {}),
    });
  }
  const subtotal = cart.subtotal;
  const fee = deliveryFee(delivery, subtotal);
  const total = round3(subtotal + fee);

  let number = newOrderNumber();
  for (let i = 0; i < 5 && (await db.order.findUnique({ where: { number }, select: { id: true } })); i++) number = newOrderNumber();

  await db.$transaction(async (tx) => {
    await tx.order.create({
      data: {
        number,
        userId,
        locale,
        customerName: `${input.firstName} ${input.lastName}`,
        customerEmail: input.email,
        customerPhone: input.phone,
        shipFullName: input.shipFullName,
        shipPhone: input.shipPhone,
        shipLine1: input.shipLine1,
        shipLine2: input.shipLine2 || null,
        shipCity: input.shipCity,
        shipGovernorate: input.shipGovernorate,
        shipPostalCode: input.shipPostalCode || null,
        deliveryMethodId: delivery.id,
        paymentMethodId: payment.id,
        subtotal: D(subtotal),
        deliveryFee: D(fee),
        total: D(total),
        customerNote: input.note || null,
        items: { create: items },
        payments: { create: { methodCode: payment.code, amount: D(total) } },
        history: { create: { status: "PENDING" } },
      },
    });
    await tx.cartItem.deleteMany({ where: { cartId: cart.id! } });
    for (const l of cart.lines) await tx.product.update({ where: { id: l.productId }, data: { salesCount: { increment: l.quantity } } });
    if (userId && input.saveAddress) {
      const count = await tx.address.count({ where: { userId } });
      await tx.address.create({
        data: { userId, fullName: input.shipFullName, phone: input.shipPhone, line1: input.shipLine1, line2: input.shipLine2 || null, city: input.shipCity, governorate: input.shipGovernorate, postalCode: input.shipPostalCode || null, isDefault: count === 0 },
      });
    }
  });
  return { ok: true, number };
}

// ───────────────────────────── Admin workflow ─────────────────────────────

/** Allowed manual transitions. CONFIRMED additionally requires every item to be stock-verified. */
export const NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "ORDERED_FROM_SUPPLIER", "CANCELLED"],
  PROCESSING: ["ORDERED_FROM_SUPPLIER", "READY_FOR_DELIVERY", "CANCELLED"],
  ORDERED_FROM_SUPPLIER: ["READY_FOR_DELIVERY", "CANCELLED"],
  READY_FOR_DELIVERY: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

export async function changeOrderStatus(orderId: string, status: OrderStatus, byUserId: string, note?: string) {
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
  if (!NEXT_STATUSES[order.status].includes(status)) throw new Error("TRANSITION_NOT_ALLOWED");
  if (status === "CONFIRMED" && order.items.some((i) => i.verificationStatus !== "CONFIRMED" || !i.offerId)) throw new Error("VERIFY_REQUIRED");
  await db.$transaction([
    db.order.update({ where: { id: orderId }, data: { status, ...(status === "CANCELLED" ? { cancelReason: note || null } : {}) } }),
    db.orderStatusHistory.create({ data: { orderId, status, note: note || null, byUserId } }),
  ]);
}
