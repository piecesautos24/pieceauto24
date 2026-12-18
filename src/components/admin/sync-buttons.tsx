"use client";
import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { syncAll, syncNow } from "@/app/admin/actions/suppliers";
import { useI18n } from "@/lib/i18n/client";
import { ActionButton } from "./ui";

export function SyncNowButton({ id }: { id: string }) {
  const { d } = useI18n();
  return <ActionButton size="sm" variant="outline" action={() => syncNow(id)}><RefreshCw className="h-3.5 w-3.5" />{d.admin.suppliers.syncNow}</ActionButton>;
}

export function SyncAllButton() {
  const { d } = useI18n();
  return <ActionButton action={() => syncAll()}><RefreshCw className="h-4 w-4" />{d.admin.sync.syncAll}</ActionButton>;
}

/** Refresh the page every few seconds while jobs are queued/running. */
export function AutoRefresh({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(t);
  }, [active, router]);
  return null;
}
