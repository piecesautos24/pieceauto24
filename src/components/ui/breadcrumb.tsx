import Link from "next/link";
import { ChevronRight } from "lucide-react";

export function Breadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="breadcrumb" className="mb-4 text-sm text-muted">
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="rtl-flip h-3.5 w-3.5" aria-hidden />}
            {it.href ? <Link href={it.href} className="hover:text-brand">{it.label}</Link> : <span className="font-medium text-fg">{it.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
