"use client";
import { useActionState, useState, useTransition } from "react";
import { Loader2, PlugZap, RefreshCw, Upload } from "lucide-react";
import { importSupplierFile, syncNow, testConnection } from "@/app/admin/actions/suppliers";
import { useI18n } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { SubmitButton } from "./ui";

export function SupplierTools({ id, canRemote, canImport }: { id: string; canRemote: boolean; canImport: boolean }) {
  const { d } = useI18n();
  const s = d.admin.suppliers;
  const [msg, setMsg] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();
  const [importState, importAction] = useActionState(importSupplierFile, undefined);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={pending} onClick={() => start(async () => setMsg(await testConnection(id)))}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlugZap className="h-4 w-4" />}{s.testConnection}
        </Button>
        {canRemote && (
          <Button disabled={pending} onClick={() => start(async () => { await syncNow(id); setMsg({ ok: true, message: d.admin.sync.queued }); })}>
            <RefreshCw className="h-4 w-4" />{s.syncNow}
          </Button>
        )}
      </div>
      {msg && <Alert tone={msg.ok ? "success" : "danger"}>{msg.message}</Alert>}
      {canImport && (
        <form action={importAction} className="space-y-2 rounded-md border border-dashed border-border p-4">
          <input type="hidden" name="id" value={id} />
          <p className="text-sm font-semibold">{s.importFile}</p>
          <p className="text-xs text-muted">{s.importFileHint}</p>
          <div className="flex flex-wrap items-center gap-2">
            <input type="file" name="file" accept=".csv,.xml,.txt" required className="text-sm file:me-3 file:rounded-md file:border-0 file:bg-subtle file:px-3 file:py-2 file:text-sm file:font-semibold" />
            <SubmitButton variant="dark" size="sm"><Upload className="h-4 w-4" />{s.import}</SubmitButton>
          </div>
          {importState?.error && <Alert tone="danger">{importState.error}</Alert>}
          {importState?.ok && <Alert tone="success">{d.common.saved}</Alert>}
        </form>
      )}
    </div>
  );
}
