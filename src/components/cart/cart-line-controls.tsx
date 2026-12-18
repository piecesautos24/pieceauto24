"use client";
import { useTransition } from "react";
import { Loader2, Minus, Plus, Trash2 } from "lucide-react";
import { removeCartLine, updateCartQty } from "@/app/actions/cart";
import { useI18n } from "@/lib/i18n/client";

export function CartLineControls({ lineId, quantity }: { lineId: string; quantity: number }) {
  const { d } = useI18n();
  const [pending, start] = useTransition();
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-9 items-center rounded-md border border-border">
        <button type="button" disabled={pending || quantity <= 1} onClick={() => start(() => updateCartQty(lineId, quantity - 1))} className="flex h-full w-8 items-center justify-center hover:bg-subtle disabled:opacity-40" aria-label="-">
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="w-9 text-center text-sm font-semibold tabular" aria-label={d.common.quantity}>
          {pending ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : quantity}
        </span>
        <button type="button" disabled={pending || quantity >= 50} onClick={() => start(() => updateCartQty(lineId, quantity + 1))} className="flex h-full w-8 items-center justify-center hover:bg-subtle disabled:opacity-40" aria-label="+">
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
      <button type="button" disabled={pending} onClick={() => start(() => removeCartLine(lineId))} className="inline-flex items-center gap-1 text-sm text-muted hover:text-danger">
        <Trash2 className="h-4 w-4" />
        <span className="hidden sm:inline">{d.cart.remove}</span>
      </button>
    </div>
  );
}
