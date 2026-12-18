"use client";
import { useTransition } from "react";
import { Globe } from "lucide-react";
import { setLocale } from "@/app/actions/preferences";
import { useI18n } from "@/lib/i18n/client";
import { LOCALES, LOCALE_LABELS } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, d } = useI18n();
  const [pending, start] = useTransition();
  return (
    <label className={cn("relative inline-flex h-10 items-center gap-1 rounded-md px-2 hover:bg-subtle", pending && "opacity-60", className)}>
      <Globe className="h-5 w-5 shrink-0" aria-hidden />
      <span className="sr-only">{d.common.language}</span>
      <select
        value={locale}
        onChange={(e) => start(() => setLocale(e.target.value))}
        className="cursor-pointer appearance-none bg-transparent text-sm font-semibold uppercase outline-none"
        aria-label={d.common.language}
      >
        {LOCALES.map((l) => (
          <option key={l} value={l} className="text-fg bg-card normal-case">
            {LOCALE_LABELS[l]}
          </option>
        ))}
      </select>
    </label>
  );
}
