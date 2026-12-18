import Link from "next/link";
import { LogOut, MapPin, Package, User, LayoutGrid } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { fmt } from "@/lib/i18n/config";
import { logoutAction } from "@/app/actions/auth";
import { Container } from "@/components/ui/misc";

export const metadata = { robots: { index: false } };

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const { d } = await getI18n();
  const links = [
    { href: "/account", label: d.account.title, icon: LayoutGrid },
    { href: "/account/orders", label: d.account.orders, icon: Package },
    { href: "/account/addresses", label: d.account.addresses, icon: MapPin },
    { href: "/account/profile", label: d.account.profile, icon: User },
  ];
  return (
    <Container className="py-8">
      <h1 className="mb-6 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{fmt(d.account.hello, { name: user.firstName })}</h1>
      <div className="grid gap-6 lg:grid-cols-[230px_minmax(0,1fr)]">
        <nav className="no-scrollbar flex gap-1 overflow-x-auto lg:flex-col">
          {links.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className="flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold hover:bg-subtle">
              <Icon className="h-4 w-4 text-brand" />{label}
            </Link>
          ))}
          <form action={logoutAction}>
            <button className="flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold text-muted hover:bg-subtle"><LogOut className="h-4 w-4" />{d.common.logout}</button>
          </form>
        </nav>
        <div className="min-w-0">{children}</div>
      </div>
    </Container>
  );
}
