import { num, round3 } from "./money";
import type { Prisma } from "@prisma/client";

type Method = { price: Prisma.Decimal | number; freeAbove: Prisma.Decimal | number | null };

export function deliveryFee(m: Method, subtotal: number): number {
  const free = m.freeAbove !== null && num(m.freeAbove) > 0 && subtotal >= num(m.freeAbove);
  return free ? 0 : round3(num(m.price));
}
