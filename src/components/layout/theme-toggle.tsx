"use client";
import { Moon, Sun } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { THEME_COOKIE } from "@/lib/i18n/config";

export function ThemeToggle({ className }: { className?: string }) {
  const { d } = useI18n();
  function toggle() {
    const dark = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", dark);
    document.cookie = `${THEME_COOKIE}=${dark ? "dark" : "light"}; path=/; max-age=31536000; samesite=lax`;
  }
  return (
    <button type="button" onClick={toggle} className={className ?? "inline-flex h-10 w-10 items-center justify-center rounded-md hover:bg-subtle"} aria-label={d.common.theme} title={`${d.common.light} / ${d.common.dark}`}>
      <Sun className="hidden h-5 w-5 dark:block" />
      <Moon className="h-5 w-5 dark:hidden" />
    </button>
  );
}
