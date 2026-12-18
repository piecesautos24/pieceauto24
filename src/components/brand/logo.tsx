import { cn } from "@/lib/utils";

/** Hex-nut symbol with a speed cut — automotive, simple, legible at 16px. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("h-9 w-9 shrink-0", className)} aria-hidden="true">
      <path d="M20 2.5 35.2 11.25v17.5L20 37.5 4.8 28.75v-17.5Z" fill="#FF6B00" />
      <circle cx="20" cy="20" r="8.2" fill="none" stroke="#fff" strokeWidth="3.4" />
      <path d="M7 27.5 33 12.5" stroke="#111" strokeWidth="2.6" strokeLinecap="round" opacity="0.9" />
    </svg>
  );
}

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)} dir="ltr">
      <LogoMark />
      {!compact && (
        <span className="font-display text-[1.35rem] font-black leading-none tracking-tight">
          <span className="text-fg">PIECE</span>
          <span className="text-fg">AUTO</span>
          <span className="text-brand">24</span>
        </span>
      )}
    </span>
  );
}
