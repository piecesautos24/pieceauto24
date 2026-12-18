"use client";
import { useState } from "react";
import Link from "next/link";
import { Menu, User, ShoppingCart, LayoutDashboard } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { Dialog } from "@/components/ui/dialog";
import { CategoryIcon } from "@/components/brand/category-icon";
import { LanguageSwitcher } from "./language-switcher";
import { ThemeToggle } from "./theme-toggle";

export function MobileMenu({ categories, isAdmin }: { categories: { slug: string; name: string; icon: string | null }[]; isAdmin: boolean }) {
  const { d } = useI18n();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex h-10 w-10 items-center justify-center rounded-md hover:bg-subtle lg:hidden" aria-label={d.common.menu}>
        <Menu className="h-6 w-6" />
      </button>
      <Dialog open={open} onClose={close} title={d.common.menu} side="start">
        <nav className="-mx-2 flex flex-col">
          <Link onClick={close} href="/account" className="flex items-center gap-3 rounded-md px-2 py-2.5 font-semibold hover:bg-subtle"><User className="h-5 w-5" />{d.common.myAccount}</Link>
          <Link onClick={close} href="/cart" className="flex items-center gap-3 rounded-md px-2 py-2.5 font-semibold hover:bg-subtle"><ShoppingCart className="h-5 w-5" />{d.common.basket}</Link>
          {isAdmin && <Link onClick={close} href="/admin" className="flex items-center gap-3 rounded-md px-2 py-2.5 font-semibold text-brand hover:bg-subtle"><LayoutDashboard className="h-5 w-5" />{d.common.admin}</Link>}
          <p className="mt-4 px-2 pb-1 text-xs font-bold uppercase tracking-wide text-muted">{d.common.categories}</p>
          {categories.map((c) => (
            <Link key={c.slug} onClick={close} href={`/c/${c.slug}`} className="flex items-center gap-3 rounded-md px-2 py-2 text-sm hover:bg-subtle">
              <CategoryIcon icon={c.icon} className="h-5 w-5 text-brand" />
              {c.name}
            </Link>
          ))}
          <div className="mt-4 flex items-center gap-2 border-t border-border px-2 pt-4">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </nav>
      </Dialog>
    </>
  );
}
