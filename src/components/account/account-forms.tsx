"use client";
import { useActionState, useEffect, useRef, useTransition } from "react";
import { Loader2, Star, Trash2 } from "lucide-react";
import { addAddress, changePassword, deactivateAccount, deleteAddress, setDefaultAddress, updateProfile, type FormState } from "@/app/actions/account";
import { useI18n } from "@/lib/i18n/client";
import { GOVERNORATES } from "@/lib/governorates";
import { Field, Input, Select } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";

function Status({ state }: { state: FormState }) {
  const { d } = useI18n();
  if (!state) return null;
  if (state.ok) return <Alert tone="success">{d.common.saved}</Alert>;
  const map: Record<string, string> = { wrongPassword: d.account.wrongPassword, weakPassword: d.auth.weakPassword };
  return <Alert tone="danger">{map[state.error ?? ""] ?? d.checkout.errors.invalid}</Alert>;
}

export function ProfileForm({ user }: { user: { firstName: string; lastName: string; phone: string | null; email: string } }) {
  const { d } = useI18n();
  const [state, action, pending] = useActionState(updateProfile, undefined);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><Status state={state} /></div>
      <Field label={d.checkout.firstName}><Input name="firstName" defaultValue={user.firstName} required /></Field>
      <Field label={d.checkout.lastName}><Input name="lastName" defaultValue={user.lastName} required /></Field>
      <Field label={d.checkout.email}><Input value={user.email} disabled dir="ltr" /></Field>
      <Field label={d.checkout.phone}><Input name="phone" defaultValue={user.phone ?? ""} dir="ltr" /></Field>
      <div className="sm:col-span-2"><Button disabled={pending}>{pending && <Loader2 className="h-4 w-4 animate-spin" />}{d.common.save}</Button></div>
    </form>
  );
}

export function PasswordForm() {
  const { d } = useI18n();
  const [state, action, pending] = useActionState(changePassword, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok) ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} action={action} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">{state?.ok ? <Alert tone="success">{d.account.passwordChanged}</Alert> : <Status state={state} />}</div>
      <Field label={d.account.currentPassword}><Input name="current" type="password" required autoComplete="current-password" /></Field>
      <Field label={d.account.newPassword} hint={d.auth.passwordHint}><Input name="password" type="password" minLength={8} required autoComplete="new-password" /></Field>
      <div className="sm:col-span-2"><Button disabled={pending}>{d.account.changePassword}</Button></div>
    </form>
  );
}

export function DeleteAccountButton() {
  const { d } = useI18n();
  const [pending, start] = useTransition();
  return (
    <Button variant="outline" className="text-danger" disabled={pending} onClick={() => { if (confirm(d.account.deleteAccountHint)) start(() => deactivateAccount()); }}>
      {d.account.deleteAccount}
    </Button>
  );
}

export function AddressForm() {
  const { d } = useI18n();
  const c = d.checkout;
  const [state, action, pending] = useActionState(addAddress, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok) ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} action={action} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><Status state={state} /></div>
      <Field label={d.account.label}><Input name="label" /></Field>
      <Field label={c.fullName}><Input name="fullName" required /></Field>
      <Field label={c.phone}><Input name="phone" type="tel" required dir="ltr" /></Field>
      <Field label={c.address1}><Input name="line1" required /></Field>
      <Field label={c.address2}><Input name="line2" /></Field>
      <Field label={c.city}><Input name="city" required /></Field>
      <Field label={c.governorate}><Select name="governorate" defaultValue="Tunis">{GOVERNORATES.map((g) => <option key={g}>{g}</option>)}</Select></Field>
      <Field label={c.postalCode}><Input name="postalCode" dir="ltr" /></Field>
      <div className="sm:col-span-2"><Button disabled={pending}>{d.account.addAddress}</Button></div>
    </form>
  );
}

export function AddressActions({ id, isDefault }: { id: string; isDefault: boolean }) {
  const { d } = useI18n();
  const [pending, start] = useTransition();
  return (
    <div className="flex gap-3 text-sm">
      {!isDefault && <button disabled={pending} onClick={() => start(() => setDefaultAddress(id))} className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"><Star className="h-4 w-4" />{d.account.setDefault}</button>}
      <button disabled={pending} onClick={() => start(() => deleteAddress(id))} className="inline-flex items-center gap-1 text-muted hover:text-danger"><Trash2 className="h-4 w-4" />{d.common.delete}</button>
    </div>
  );
}
