"use client";
import { useFormStatus } from "react-dom";
import { useTransition } from "react";
import { Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/client";

/** Submit button that shows a spinner while its <form action={serverAction}> is running. */
export function SubmitButton({ children, ...props }: ButtonProps) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending || props.disabled} {...props}>
      {pending && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </Button>
  );
}

/** Runs a bound server action after a confirm() prompt. */
export function ConfirmAction({ action, message, children, ...props }: ButtonProps & { action: () => Promise<unknown>; message?: string }) {
  const { d } = useI18n();
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      disabled={pending}
      onClick={() => {
        if (confirm(message ?? d.admin.common.confirmDelete)) start(async () => void (await action()));
      }}
      {...props}
    >
      {pending && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </Button>
  );
}

/** Runs a bound server action without confirmation (e.g. toggles). */
export function ActionButton({ action, children, ...props }: ButtonProps & { action: () => Promise<unknown> }) {
  const [pending, start] = useTransition();
  return (
    <Button type="button" disabled={pending} onClick={() => start(async () => void (await action()))} {...props}>
      {pending && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </Button>
  );
}
