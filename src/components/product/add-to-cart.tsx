"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Minus, Plus, ShoppingCart } from "lucide-react";
import { addToCart } from "@/app/actions/cart";
import { useI18n } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function AddToCartButton({ productId, disabled, withQuantity, size = "md", className }: { productId: string; disabled?: boolean; withQuantity?: boolean; size?: "sm" | "md" | "lg"; className?: string }) {
  const { d } = useI18n();
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const [pending, start] = useTransition();
  const [state, setState] = useState<"idle" | "added" | "error">("idle");

  function add() {
    start(async () => {
      const r = await addToCart(productId, qty);
      setState(r.ok ? "added" : "error");
      if (r.ok) {
        router.refresh();
        setTimeout(() => setState("idle"), 2200);
      }
    });
  }

  if (disabled) {
    return (
      <Button variant="secondary" size={size} disabled className={cn("w-full", className)}>
        {d.product.outOfStock}
      </Button>
    );
  }
  return (
    <div className={cn("flex gap-2", className)}>
      {withQuantity && (
        <div className="flex h-12 items-center rounded-md border border-border">
          <button type="button" className="flex h-full w-10 items-center justify-center hover:bg-subtle" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="-">
            <Minus className="h-4 w-4" />
          </button>
          <input
            type="number"
            min={1}
            max={50}
            value={qty}
            onChange={(e) => setQty(Math.min(50, Math.max(1, Number(e.target.value) || 1)))}
            className="h-full w-12 border-x border-border bg-transparent text-center font-semibold tabular outline-none"
            aria-label={d.common.quantity}
          />
          <button type="button" className="flex h-full w-10 items-center justify-center hover:bg-subtle" onClick={() => setQty((q) => Math.min(50, q + 1))} aria-label="+">
            <Plus className="h-4 w-4" />
          </button>
        </div>
      )}
      <Button type="button" onClick={add} disabled={pending} size={size} variant={state === "added" ? "dark" : "primary"} className="flex-1">
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : state === "added" ? <Check className="h-4 w-4" /> : <ShoppingCart className="h-4 w-4" />}
        {state === "added" ? d.product.added : state === "error" ? d.common.errorGeneric : d.product.addToBasket}
      </Button>
    </div>
  );
}
