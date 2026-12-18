"use client";
import { useTransition } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { selectVehicle } from "@/app/actions/preferences";

export function SelectEngineButton({ engineId, children }: { engineId: string; children: React.ReactNode }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(() => selectVehicle(engineId))}
      className="group flex w-full items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 text-start hover:border-brand disabled:opacity-60"
    >
      <div className="min-w-0">{children}</div>
      {pending ? <Loader2 className="h-5 w-5 shrink-0 animate-spin text-brand" /> : <ArrowRight className="rtl-flip h-5 w-5 shrink-0 text-muted group-hover:text-brand" />}
    </button>
  );
}
