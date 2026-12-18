"use client";
import { useActionState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { loginAction, registerAction, type AuthState } from "@/app/actions/auth";
import { useI18n } from "@/lib/i18n/client";
import { Field, Input } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";

function ErrorMsg({ state }: { state: AuthState }) {
  const { d } = useI18n();
  if (!state?.error) return null;
  const msg = state.error === "invalid" ? d.checkout.errors.invalid : d.auth[state.error];
  return <Alert tone="danger">{msg}</Alert>;
}

export function LoginForm({ next }: { next?: string }) {
  const { d } = useI18n();
  const [state, action, pending] = useActionState(loginAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next ?? ""} />
      <ErrorMsg state={state} />
      <Field label={d.auth.email}><Input name="email" type="email" required autoComplete="email" dir="ltr" /></Field>
      <Field label={d.auth.password}><Input name="password" type="password" required autoComplete="current-password" /></Field>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending && <Loader2 className="h-4 w-4 animate-spin" />}{d.common.login}</Button>
      <p className="text-center text-sm text-muted">{d.auth.noAccount} <Link href={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-brand hover:underline">{d.common.register}</Link></p>
    </form>
  );
}

export function RegisterForm({ next }: { next?: string }) {
  const { d } = useI18n();
  const [state, action, pending] = useActionState(registerAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next ?? ""} />
      <ErrorMsg state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={d.checkout.firstName}><Input name="firstName" required autoComplete="given-name" /></Field>
        <Field label={d.checkout.lastName}><Input name="lastName" required autoComplete="family-name" /></Field>
      </div>
      <Field label={d.auth.email}><Input name="email" type="email" required autoComplete="email" dir="ltr" /></Field>
      <Field label={<>{d.checkout.phone} <span className="text-muted">({d.common.optional})</span></>}><Input name="phone" type="tel" autoComplete="tel" dir="ltr" /></Field>
      <Field label={d.auth.password} hint={d.auth.passwordHint}><Input name="password" type="password" required minLength={8} autoComplete="new-password" /></Field>
      <Field label={d.auth.confirmPassword}><Input name="confirm" type="password" required minLength={8} autoComplete="new-password" /></Field>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending && <Loader2 className="h-4 w-4 animate-spin" />}{d.common.register}</Button>
      <p className="text-center text-sm text-muted">{d.auth.haveAccount} <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-brand hover:underline">{d.common.login}</Link></p>
    </form>
  );
}
