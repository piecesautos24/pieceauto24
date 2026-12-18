"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeftRight, Boxes, ClipboardList, Factory, Layers, LayoutDashboard, Percent, RefreshCw, Settings, Users } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

export function AdminNav({ onNavigate }: { onNavigate?: () => void }) {
  const { d } = useI18n();
  const n = d.admin.nav;
  const path = usePathname();
  const items = [
    { href: "/admin", label: n.dashboard, icon: LayoutDashboard },
    { href: "/admin/orders", label: n.orders, icon: ClipboardList },
    { href: "/admin/sourcing", label: n.sourcing, icon: ArrowLeftRight },
    { href: "/admin/products", label: n.products, icon: Boxes },
    { href: "/admin/catalog", label: n.catalog, icon: Layers },
    { href: "/admin/suppliers", label: n.suppliers, icon: Factory },
    { href: "/admin/sync", label: n.sync, icon: RefreshCw },
    { href: "/admin/pricing", label: n.pricing, icon: Percent },
    { href: "/admin/customers", label: n.customers, icon: Users },
    { href: "/admin/settings", label: n.settings, icon: Settings },
  ];
  return (
    <nav className="flex flex-col gap-0.5">
      {items.map(({ href, label, icon: Icon }) => {
        const active = href === "/admin" ? path === "/admin" : path.startsWith(href);
        return (
          <Link key={href} href={href} onClick={onNavigate} className={cn("flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium", active ? "bg-brand text-white" : "text-white/75 hover:bg-white/10 hover:text-white")}>
            <Icon className="h-4 w-4" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
