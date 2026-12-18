"use client";
import { AlertTriangle } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";

/** Admin error boundary: actions throw validation / business-rule errors (e.g. "category in use"). */
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { d } = useI18n();
  return (
    <div className="mx-auto max-w-xl rounded-lg border border-danger/30 bg-danger/5 p-6">
      <p className="flex items-center gap-2 font-semibold text-danger"><AlertTriangle className="h-5 w-5" />{d.common.errorGeneric}</p>
      {/* In production React redacts server error messages; the digest links to the server log. */}
      <p className="mt-2 break-words text-sm text-muted">{error.message}{error.digest ? ` (ref ${error.digest})` : ""}</p>
      <Button onClick={reset} className="mt-4" variant="dark">{d.common.back}</Button>
    </div>
  );
}
