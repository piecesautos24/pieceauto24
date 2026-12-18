"use client";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Accessible modal based on the native <dialog> element. */
export function Dialog({ open, onClose, title, children, className, side }: { open: boolean; onClose: () => void; title: React.ReactNode; children: React.ReactNode; className?: string; side?: "start" }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={cn(
        "m-auto w-[calc(100%-2rem)] max-w-3xl rounded-lg border border-border bg-card p-0 text-fg shadow-2xl backdrop:bg-black/50",
        side === "start" && "ms-0 me-auto mt-0 mb-0 h-dvh max-h-dvh w-[85vw] max-w-sm rounded-none",
        className,
      )}
    >
      <div className="flex items-center justify-between border-b border-border px-5 py-3">
        <h2 className="text-base font-bold">{title}</h2>
        <button type="button" onClick={onClose} className="rounded-md p-1.5 hover:bg-subtle" aria-label="×">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="p-5">{open && children}</div>
    </dialog>
  );
}
