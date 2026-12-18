"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check, Loader2, ShieldCheck } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { formatPrice } from "@/lib/money";
import { GOVERNORATES } from "@/lib/governorates";
import { placeOrderAction } from "@/app/actions/checkout";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea, Checkbox } from "@/components/ui/form";
import { Alert, Card } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

type Method = { id: string; name: string; price: number; freeAbove: number | null; extraDaysMin: number; extraDaysMax: number; instructions?: string | null };
type Address = { id: string; label: string | null; fullName: string; phone: string; line1: string; line2: string | null; city: string; governorate: string; postalCode: string | null; isDefault: boolean };
type Line = { id: string; name: string; quantity: number; lineTotal: number };

export function CheckoutForm(props: {
  user: { firstName: string; lastName: string; email: string; phone: string | null } | null;
  addresses: Address[];
  deliveries: Method[];
  payments: Method[];
  lines: Line[];
  subtotal: number;
  deliveryDaysMin: number;
  deliveryDaysMax: number;
}) {
  const { d, locale } = useI18n();
  const c = d.checkout;
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const def = props.addresses.find((a) => a.isDefault) ?? props.addresses[0];
  const [addressId, setAddressId] = useState(def?.id ?? "new");
  const [f, setF] = useState({
    firstName: props.user?.firstName ?? "",
    lastName: props.user?.lastName ?? "",
    email: props.user?.email ?? "",
    phone: props.user?.phone ?? "",
    shipFullName: def?.fullName ?? "",
    shipPhone: def?.phone ?? "",
    shipLine1: def?.line1 ?? "",
    shipLine2: def?.line2 ?? "",
    shipCity: def?.city ?? "",
    shipGovernorate: def?.governorate ?? "Tunis",
    shipPostalCode: def?.postalCode ?? "",
    saveAddress: !!props.user && props.addresses.length === 0,
    deliveryMethodId: props.deliveries[0]?.id ?? "",
    paymentMethodId: props.payments[0]?.id ?? "",
    note: "",
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF((s) => ({ ...s, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value }));

  function pickAddress(id: string) {
    setAddressId(id);
    const a = props.addresses.find((x) => x.id === id);
    if (a) setF((s) => ({ ...s, shipFullName: a.fullName, shipPhone: a.phone, shipLine1: a.line1, shipLine2: a.line2 ?? "", shipCity: a.city, shipGovernorate: a.governorate, shipPostalCode: a.postalCode ?? "", saveAddress: false }));
    else setF((s) => ({ ...s, shipFullName: `${s.firstName} ${s.lastName}`.trim(), shipPhone: s.phone, shipLine1: "", shipLine2: "", shipCity: "", shipPostalCode: "" }));
  }

  const delivery = props.deliveries.find((m) => m.id === f.deliveryMethodId);
  const payment = props.payments.find((m) => m.id === f.paymentMethodId);
  const fee = useMemo(() => (delivery ? (delivery.freeAbove && props.subtotal >= delivery.freeAbove ? 0 : delivery.price) : 0), [delivery, props.subtotal]);
  const valid = {
    1: !!(f.firstName.trim() && f.lastName.trim() && /^\S+@\S+\.\S+$/.test(f.email) && f.phone.trim().length >= 6),
    2: !!(f.shipFullName.trim().length >= 2 && f.shipPhone.trim().length >= 6 && f.shipLine1.trim().length >= 3 && f.shipCity.trim().length >= 2 && f.shipGovernorate),
    3: !!delivery,
    4: !!payment,
  } as Record<number, boolean>;

  const steps = [c.step1, c.step2, c.step3, c.step4, c.step5];

  function next(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (step < 5) {
      if (valid[step]) setStep(step + 1);
      else setError(c.errors.invalid);
      return;
    }
    start(async () => {
      const r = await placeOrderAction(f);
      if (r.ok) router.push(`/checkout/success/${r.number}`);
      else {
        setError(c.errors[r.error]);
        if (r.error === "unavailable" || r.error === "cartEmpty") router.refresh();
      }
    });
  }

  const summary = (
    <Card className="p-5">
      <ul className="space-y-2 text-sm">
        {props.lines.map((l) => (
          <li key={l.id} className="flex justify-between gap-3"><span className="min-w-0 truncate">{l.quantity} × {l.name}</span><span className="shrink-0 tabular">{formatPrice(l.lineTotal, locale)}</span></li>
        ))}
      </ul>
      <dl className="mt-4 space-y-1.5 border-t border-border pt-4 text-sm">
        <div className="flex justify-between"><dt>{d.cart.subtotal}</dt><dd className="tabular">{formatPrice(props.subtotal, locale)}</dd></div>
        <div className="flex justify-between"><dt>{d.cart.delivery}</dt><dd className="tabular">{fee === 0 ? d.cart.free : formatPrice(fee, locale)}</dd></div>
        <div className="flex justify-between border-t border-border pt-2 text-base"><dt className="font-bold">{d.cart.total}</dt><dd className="font-extrabold tabular">{formatPrice(props.subtotal + fee, locale)}</dd></div>
      </dl>
    </Card>
  );

  return (
    <form onSubmit={next} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0">
        <ol className="no-scrollbar mb-6 flex gap-1 overflow-x-auto">
          {steps.map((s, i) => (
            <li key={s} className="flex shrink-0 items-center">
              <button type="button" disabled={i + 1 > step} onClick={() => setStep(i + 1)} className={cn("flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-semibold", i + 1 === step ? "text-fg" : i + 1 < step ? "text-brand" : "text-muted")}>
                <span className={cn("flex h-6 w-6 items-center justify-center rounded-full text-xs", i + 1 === step ? "bg-brand text-white" : i + 1 < step ? "bg-brand-soft text-brand" : "bg-subtle")}>
                  {i + 1 < step ? <Check className="h-3.5 w-3.5" /> : i + 1}
                </span>
                {s}
              </button>
              {i < 4 && <span className="mx-1 h-px w-4 bg-border" />}
            </li>
          ))}
        </ol>

        <Card className="p-5 sm:p-6">
          {step === 1 && (
            <div className="grid gap-4 sm:grid-cols-2">
              {!props.user && <p className="text-sm text-muted sm:col-span-2">{c.accountHint} <Link href="/login?next=/checkout" className="font-semibold text-brand hover:underline">{d.common.login}</Link></p>}
              <Field label={c.firstName}><Input required value={f.firstName} onChange={set("firstName")} autoComplete="given-name" /></Field>
              <Field label={c.lastName}><Input required value={f.lastName} onChange={set("lastName")} autoComplete="family-name" /></Field>
              <Field label={c.email}><Input required type="email" value={f.email} onChange={set("email")} autoComplete="email" dir="ltr" /></Field>
              <Field label={c.phone}><Input required type="tel" value={f.phone} onChange={set("phone")} autoComplete="tel" dir="ltr" placeholder="+216 …" /></Field>
            </div>
          )}
          {step === 2 && (
            <div className="grid gap-4 sm:grid-cols-2">
              {props.addresses.length > 0 && (
                <div className="space-y-2 sm:col-span-2">
                  <p className="text-sm font-bold">{c.savedAddresses}</p>
                  {[...props.addresses, null].map((a) => (
                    <label key={a?.id ?? "new"} className={cn("flex cursor-pointer gap-3 rounded-md border p-3 text-sm", addressId === (a?.id ?? "new") ? "border-brand bg-brand-soft" : "border-border")}>
                      <input type="radio" name="addr" checked={addressId === (a?.id ?? "new")} onChange={() => pickAddress(a?.id ?? "new")} className="mt-0.5 accent-[var(--brand)]" />
                      {a ? <span><b>{a.label ?? a.fullName}</b> — {a.line1}, {a.city}, {a.governorate}</span> : <b>{c.newAddress}</b>}
                    </label>
                  ))}
                </div>
              )}
              <Field label={c.fullName}><Input required value={f.shipFullName} onChange={set("shipFullName")} autoComplete="name" /></Field>
              <Field label={c.phone}><Input required type="tel" value={f.shipPhone} onChange={set("shipPhone")} dir="ltr" /></Field>
              <Field label={c.address1} className="sm:col-span-2"><Input required value={f.shipLine1} onChange={set("shipLine1")} autoComplete="address-line1" /></Field>
              <Field label={<>{c.address2} <span className="text-muted">({d.common.optional})</span></>} className="sm:col-span-2"><Input value={f.shipLine2} onChange={set("shipLine2")} autoComplete="address-line2" /></Field>
              <Field label={c.city}><Input required value={f.shipCity} onChange={set("shipCity")} autoComplete="address-level2" /></Field>
              <Field label={c.governorate}>
                <Select value={f.shipGovernorate} onChange={set("shipGovernorate")}>{GOVERNORATES.map((g) => <option key={g}>{g}</option>)}</Select>
              </Field>
              <Field label={<>{c.postalCode} <span className="text-muted">({d.common.optional})</span></>}><Input value={f.shipPostalCode} onChange={set("shipPostalCode")} inputMode="numeric" dir="ltr" /></Field>
              {props.user && addressId === "new" && <Checkbox className="self-end pb-2" label={d.account.addAddress} checked={f.saveAddress} onChange={set("saveAddress")} />}
            </div>
          )}
          {step === 3 && (
            <fieldset className="space-y-2">
              <legend className="mb-3 font-bold">{c.deliveryMethod}</legend>
              {props.deliveries.map((m) => {
                const price = m.freeAbove && props.subtotal >= m.freeAbove ? 0 : m.price;
                return (
                  <label key={m.id} className={cn("flex cursor-pointer items-center gap-3 rounded-md border p-4", f.deliveryMethodId === m.id ? "border-brand bg-brand-soft" : "border-border")}>
                    <input type="radio" name="delivery" checked={f.deliveryMethodId === m.id} onChange={() => setF((s) => ({ ...s, deliveryMethodId: m.id }))} className="accent-[var(--brand)]" />
                    <span className="flex-1">
                      <span className="block font-semibold">{m.name}</span>
                      <span className="text-xs text-muted">{d.availability.delivery.replace("{min}", String(props.deliveryDaysMin + m.extraDaysMin)).replace("{max}", String(props.deliveryDaysMax + m.extraDaysMax))}</span>
                    </span>
                    <span className="font-bold tabular">{price === 0 ? d.cart.free : formatPrice(price, locale)}</span>
                  </label>
                );
              })}
            </fieldset>
          )}
          {step === 4 && (
            <fieldset className="space-y-2">
              <legend className="mb-3 font-bold">{c.paymentMethod}</legend>
              {props.payments.length === 0 && <Alert tone="warning">{c.noPaymentMethods}</Alert>}
              {props.payments.map((m) => (
                <label key={m.id} className={cn("flex cursor-pointer items-start gap-3 rounded-md border p-4", f.paymentMethodId === m.id ? "border-brand bg-brand-soft" : "border-border")}>
                  <input type="radio" name="payment" checked={f.paymentMethodId === m.id} onChange={() => setF((s) => ({ ...s, paymentMethodId: m.id }))} className="mt-1 accent-[var(--brand)]" />
                  <span><span className="block font-semibold">{m.name}</span>{m.instructions && <span className="text-xs text-muted">{m.instructions}</span>}</span>
                </label>
              ))}
            </fieldset>
          )}
          {step === 5 && (
            <div className="space-y-5 text-sm">
              <h2 className="text-lg font-bold">{c.review}</h2>
              {[
                [c.step1, `${f.firstName} ${f.lastName} · ${f.email} · ${f.phone}`, 1],
                [c.step2, `${f.shipFullName}, ${f.shipLine1}${f.shipLine2 ? `, ${f.shipLine2}` : ""}, ${f.shipCity} ${f.shipPostalCode}, ${f.shipGovernorate} · ${f.shipPhone}`, 2],
                [c.step3, delivery?.name ?? "", 3],
                [c.step4, payment?.name ?? "", 4],
              ].map(([label, value, s]) => (
                <div key={String(s)} className="flex items-start justify-between gap-3 border-b border-border pb-3">
                  <div><p className="font-semibold">{label}</p><p className="text-muted">{value}</p></div>
                  <button type="button" onClick={() => setStep(Number(s))} className="text-sm font-semibold text-brand hover:underline">{c.edit}</button>
                </div>
              ))}
              <Field label={<>{c.note} <span className="text-muted">({d.common.optional})</span></>}><Textarea value={f.note} onChange={set("note")} maxLength={1000} /></Field>
              <Alert tone="info">{c.stockNotice}</Alert>
            </div>
          )}

          {error && <Alert tone="danger" className="mt-4">{error}</Alert>}
          <div className="mt-6 flex items-center justify-between gap-3">
            {step > 1 ? <Button type="button" variant="outline" onClick={() => setStep(step - 1)}>{d.common.back}</Button> : <span />}
            <Button type="submit" size="lg" disabled={pending || (step === 4 && !payment)}>
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              {step < 5 ? d.common.continue : c.placeOrder}
            </Button>
          </div>
        </Card>
      </div>
      <aside className="space-y-3 lg:sticky lg:top-36 lg:self-start">
        {summary}
        <p className="flex gap-2 text-xs text-muted"><ShieldCheck className="h-4 w-4 shrink-0 text-brand" />{d.product.verifiedNote}</p>
      </aside>
    </form>
  );
}
