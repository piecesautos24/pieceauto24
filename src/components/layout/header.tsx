import Link from "next/link";
import { Suspense } from "react";
import { LayoutDashboard, ShoppingCart, User } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { cartCount } from "@/lib/cart";
import { getCategoryTree, getSelectedVehicle } from "@/lib/catalog/queries";
import { Logo } from "@/components/brand/logo";
import { Container } from "@/components/ui/misc";
import { SearchBar } from "./search-bar";
import { LanguageSwitcher } from "./language-switcher";
import { ThemeToggle } from "./theme-toggle";
import { MobileMenu } from "./mobile-menu";
import { VehicleChip } from "@/components/vehicle/vehicle-chip";

export async function Header() {
  const { d, locale } = await getI18n();
  const [user, count, cats, vehicle] = await Promise.all([getCurrentUser(), cartCount(), getCategoryTree(locale), getSelectedVehicle()]);
  const top = cats.map((c) => ({ slug: c.slug, name: c.name, icon: c.icon }));
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-bg/95 backdrop-blur">
      <Container className="flex h-16 items-center gap-2 sm:gap-4">
        <MobileMenu categories={top} isAdmin={user?.role === "ADMIN"} />
        <Link href="/" aria-label="PieceAuto24" className="shrink-0">
          <Logo className="hidden sm:inline-flex" />
          <Logo compact className="sm:hidden" />
        </Link>
        <div className="hidden flex-1 md:block">
          <Suspense><SearchBar /></Suspense>
        </div>
        <div className="ms-auto flex items-center gap-0.5 md:ms-0">
          <div className="hidden lg:flex lg:items-center">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
          {user?.role === "ADMIN" && (
            <Link href="/admin" className="hidden h-10 items-center gap-1.5 rounded-md px-2 text-sm font-semibold text-brand hover:bg-subtle lg:inline-flex">
              <LayoutDashboard className="h-5 w-5" />
              {d.common.admin}
            </Link>
          )}
          <Link href="/account" className="inline-flex h-10 items-center gap-1.5 rounded-md px-2 text-sm font-semibold hover:bg-subtle" aria-label={d.common.myAccount}>
            <User className="h-5 w-5" />
            <span className="hidden xl:inline">{user ? user.firstName : d.common.myAccount}</span>
          </Link>
          <Link href="/cart" className="relative inline-flex h-10 items-center gap-1.5 rounded-md px-2 text-sm font-semibold hover:bg-subtle" aria-label={`${d.common.basket} (${count})`}>
            <ShoppingCart className="h-5 w-5" />
            <span className="hidden xl:inline">{d.common.basket}</span>
            {count > 0 && (
              <span className="absolute -top-0.5 end-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[11px] font-bold text-white tabular">{count}</span>
            )}
          </Link>
        </div>
      </Container>
      <div className="border-t border-border px-4 pb-3 pt-2 md:hidden">
        <Suspense><SearchBar /></Suspense>
      </div>
      <div className="bg-[#111111] text-white">
        <Container className="flex h-12 items-center gap-3">
          <VehicleChip vehicle={vehicle ? { engineId: vehicle.engineId, label: vehicle.label } : null} className="min-w-0 shrink" />
          <nav className="no-scrollbar hidden min-w-0 flex-1 items-center gap-1 overflow-x-auto lg:flex" aria-label={d.common.categories}>
            <Link href="/categories" className="shrink-0 rounded px-2.5 py-1.5 text-sm font-bold text-brand hover:bg-white/10">{d.common.allCategories}</Link>
            {top.slice(0, 7).map((c) => (
              <Link key={c.slug} href={`/c/${c.slug}`} className="shrink-0 rounded px-2.5 py-1.5 text-sm text-white/85 hover:bg-white/10 hover:text-white">{c.name}</Link>
            ))}
          </nav>
          <Link href="/categories" className="ms-auto shrink-0 text-sm font-semibold text-brand lg:hidden">{d.common.categories}</Link>
        </Container>
      </div>
    </header>
  );
}
