import Link from "next/link";
import { ExternalLink, LogOut, ShieldAlert } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { I18nProvider } from "@/lib/i18n/client";
import { logoutAction } from "@/app/actions/auth";
import { Logo } from "@/components/brand/logo";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { AdminNav } from "./admin-nav";
import { MobileAdminNav } from "./mobile-admin-nav";

export const metadata = { title: "Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  const { d, locale, dir } = await getI18n();
  return (
    <I18nProvider value={{ locale, d, dir }}>
    <div className="min-h-dvh bg-subtle lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col bg-[#111] p-4 lg:flex">
        <Link href="/admin" className="mb-6 px-2 [&_.text-fg]:text-white"><Logo /></Link>
        <AdminNav />
        <div className="mt-auto space-y-1 border-t border-white/10 pt-4 text-sm text-white/60">
          <p className="truncate px-3">{user.email}</p>
          <Link href="/" className="flex items-center gap-2 rounded-md px-3 py-2 hover:bg-white/10 hover:text-white"><ExternalLink className="h-4 w-4" />{d.admin.nav.backToStore}</Link>
          <form action={logoutAction}><button className="flex w-full items-center gap-2 rounded-md px-3 py-2 hover:bg-white/10 hover:text-white"><LogOut className="h-4 w-4" />{d.common.logout}</button></form>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-border bg-bg px-4">
          <MobileAdminNav />
          <Link href="/admin" className="lg:hidden"><Logo compact /></Link>
          <span className="hidden items-center gap-1.5 rounded bg-brand-soft px-2 py-1 text-xs font-semibold text-brand sm:inline-flex"><ShieldAlert className="h-3.5 w-3.5" />{d.admin.internalOnly}</span>
          <div className="ms-auto flex items-center"><LanguageSwitcher /><ThemeToggle /></div>
        </header>
        <main className="p-4 sm:p-6">{children}</main>
      </div>
    </div>
    </I18nProvider>
  );
}
