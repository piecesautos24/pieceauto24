"use client";
import { useState, useTransition } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { recomputeAllPrices } from "@/app/admin/actions/pricing";
import { useI18n } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";

export function RecomputeButton() {
  const { d } = useI18n();
  const [pending, start] = useTransition();
  const [n, setN] = useState<number | null>(null);
  return (
    <div className="flex items-center gap-3">
      {n !== null && <span className="text-sm text-success">{d.admin.pricing.recomputed.replace("{count}", String(n))}</span>}
      <Button variant="outline" disabled={pending} onClick={() => start(async () => setN(await recomputeAllPrices()))}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}{d.admin.pricing.recomputeAll}
      </Button>
    </div>
  );
}
