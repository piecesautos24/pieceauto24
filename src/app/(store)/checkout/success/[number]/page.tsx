import { notFound } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { fmt } from "@/lib/i18n/config";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Container } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";

export const metadata = { robots: { index: false } };

export default async function SuccessPage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const { d } = await getI18n();
  const order = await db.order.findUnique({ where: { number }, select: { number: true, userId: true } });
  if (!order) notFound();
  const user = await getCurrentUser();
  return (
    <Container className="max-w-2xl py-16 text-center">
      <CheckCircle2 className="mx-auto h-16 w-16 text-success" strokeWidth={1.5} />
      <h1 className="mt-4 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{d.checkout.successTitle}</h1>
      <p className="mt-3 text-muted">{fmt(d.checkout.successText, { number: order.number })}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {user && order.userId === user.id && <ButtonLink href={`/account/orders/${order.number}`}>{d.checkout.viewOrder}</ButtonLink>}
        <ButtonLink href="/" variant="outline">{d.cart.continueShopping}</ButtonLink>
      </div>
    </Container>
  );
}
