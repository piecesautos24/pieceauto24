"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

export function SearchBar({ className, size = "md", autoFocus }: { className?: string; size?: "md" | "lg"; autoFocus?: boolean }) {
  const { d } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  return (
    <form
      role="search"
      className={cn("flex w-full", className)}
      onSubmit={(e) => {
        e.preventDefault();
        if (q.trim()) router.push(`/search?q=${encodeURIComponent(q.trim())}`);
      }}
    >
      <input
        type="search"
        name="q"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={d.common.searchPlaceholder}
        aria-label={d.common.search}
        autoFocus={autoFocus}
        className={cn(
          "min-w-0 flex-1 rounded-s-md border border-e-0 border-border bg-card px-4 text-fg placeholder:text-muted/80 focus:border-brand focus:outline-none",
          size === "lg" ? "h-14 text-base" : "h-11 text-sm",
        )}
      />
      <button type="submit" className={cn("inline-flex items-center gap-2 rounded-e-md bg-brand px-4 font-semibold text-white hover:bg-brand-hover", size === "lg" ? "h-14 px-6" : "h-11")}>
        <Search className="h-5 w-5" />
        <span className={cn(size === "md" && "sr-only sm:not-sr-only")}>{d.common.search}</span>
      </button>
    </form>
  );
}
