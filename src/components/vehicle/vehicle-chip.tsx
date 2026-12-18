"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { Car, ChevronDown, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { clearVehicle } from "@/app/actions/preferences";
import { Dialog } from "@/components/ui/dialog";
import { VehicleSelector } from "./vehicle-selector";
import { cn } from "@/lib/utils";

export function VehicleChip({ vehicle, className }: { vehicle: { engineId: string; label: string } | null; className?: string }) {
  const { d } = useI18n();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <div className={cn("flex min-w-0 items-center gap-1", className)}>
        {vehicle ? (
          <>
            <Link href={`/vehicle/${vehicle.engineId}`} className="flex min-w-0 items-center gap-2 rounded-md bg-brand px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-hover">
              <Car className="h-4 w-4 shrink-0" />
              <span className="truncate">{vehicle.label}</span>
            </Link>
            <button type="button" onClick={() => setOpen(true)} className="rounded-md px-2 py-1.5 text-xs font-semibold underline-offset-2 hover:underline">
              {d.common.changeVehicle}
            </button>
            <button type="button" disabled={pending} onClick={() => start(() => clearVehicle())} className="rounded-md p-1.5 hover:bg-white/10" aria-label={d.common.clearVehicle} title={d.common.clearVehicle}>
              <X className="h-4 w-4" />
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-2 rounded-md border border-white/25 px-3 py-1.5 text-sm font-semibold hover:border-brand hover:text-brand">
            <Car className="h-4 w-4" />
            {d.common.selectVehicle}
            <ChevronDown className="h-4 w-4" />
          </button>
        )}
      </div>
      <Dialog open={open} onClose={() => setOpen(false)} title={d.vehicleSelector.title}>
        <VehicleSelector layout="stack" />
      </Dialog>
    </>
  );
}
