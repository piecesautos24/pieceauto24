"use client";
import { useActionState, useState, useTransition } from "react";
import { CheckCircle2, Loader2, ShieldQuestion, XCircle } from "lucide-react";
import type { OrderStatus } from "@prisma/client";
import { markItemVerification, refundPayment, updateOrderStatus, verifyItemStock } from "@/app/admin/actions/orders";
import { useI18n } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";
import { SubmitButton } from "./ui";

export function StatusForm({ orderId, next }: { orderId: string; next: OrderStatus[] }) {
  const { d } = useI18n();
  const [state, action] = useActionState(updateOrderStatus, undefined);
  if (!next.length) return null;
  const err = state?.error === "VERIFY_REQUIRED" ? d.admin.orders.verifyRequired : state?.error;
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="orderId" value={orderId} />
      <Field label={d.admin.orders.changeStatus}>
        <Select name="status">{next.map((s) => <option key={s} value={s}>{d.orderStatus[s]}</option>)}</Select>
      </Field>
      <Field label={d.admin.orders.statusNote}><Input name="note" maxLength={500} /></Field>
      {err && <Alert tone="danger">{err}</Alert>}
      {state?.ok && <Alert tone="success">{d.common.saved}</Alert>}
      <SubmitButton className="w-full">{d.common.confirm}</SubmitButton>
    </form>
  );
}

export function VerifyItem({ itemId, hasOffer, locked }: { itemId: string; hasOffer: boolean; locked: boolean }) {
  const { d } = useI18n();
  const o = d.admin.orders;
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  if (locked) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Button size="sm" variant="outline" disabled={pending || !hasOffer} onClick={() => start(async () => {
        const r = await verifyItemStock(itemId);
        setMsg(r.result === "manual" ? o.manualVerify : r.result === "no_offer" ? o.noSupplier : `${o.verification[r.result === "confirmed" ? "CONFIRMED" : "UNAVAILABLE"]} (stock ${r.stock})`);
      })}>
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldQuestion className="h-3.5 w-3.5" />}{o.verifyStock}
      </Button>
      <Button size="sm" variant="ghost" className="text-success" disabled={pending || !hasOffer} onClick={() => start(() => markItemVerification(itemId, "CONFIRMED"))}><CheckCircle2 className="h-3.5 w-3.5" />{o.markConfirmed}</Button>
      <Button size="sm" variant="ghost" className="text-danger" disabled={pending} onClick={() => start(() => markItemVerification(itemId, "UNAVAILABLE"))}><XCircle className="h-3.5 w-3.5" />{o.markUnavailable}</Button>
      {msg && <p className="w-full text-xs text-muted">{msg}</p>}
    </div>
  );
}

export function RefundForm({ paymentId, max }: { paymentId: string; max: number }) {
  const { d } = useI18n();
  const [state, action] = useActionState(refundPayment, undefined);
  if (max <= 0) return null;
  return (
    <form action={action} className="mt-2 flex flex-wrap items-center gap-2">
      <input type="hidden" name="paymentId" value={paymentId} />
      <Input name="amount" type="number" step="0.001" min="0.001" max={max} defaultValue={max} className="h-8 w-28" aria-label={d.admin.orders.refundAmount} />
      <SubmitButton size="sm" variant="outline">{d.admin.orders.refund}</SubmitButton>
      {state?.error && <span className="text-xs text-danger">{state.error}</span>}
    </form>
  );
}
