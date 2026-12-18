import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { db } from "@/lib/db";
import { formatPrice, num } from "@/lib/money";
import { dateTime } from "@/lib/admin-format";
import { toggleCustomerActive } from "@/app/admin/actions/settings";
import { Badge, Card } from "@/components/ui/misc";
import { Input } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/admin/page-header";
import { Table, THead, Th, Td, Tr } from "@/components/admin/table";
import { ConfirmAction } from "@/components/admin/ui";

export default async function AdminCustomers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireAdmin();
  const { d, locale } = await getI18n();
  const c = d.admin.customers;
  const q = (await searchParams).q?.trim() ?? "";
  const where: Prisma.UserWhereInput = q
    ? { OR: [{ email: { contains: q, mode: "insensitive" } }, { firstName: { contains: q, mode: "insensitive" } }, { lastName: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] }
    : {};
  const users = await db.user.findMany({ where, orderBy: { createdAt: "desc" }, take: 200 });
  const stats = users.length
    ? await db.order.groupBy({ by: ["userId"], where: { userId: { in: users.map((u) => u.id) }, status: { not: "CANCELLED" } }, _count: true, _sum: { total: true }, _max: { createdAt: true } })
    : [];
  const byUser = new Map(stats.map((s) => [s.userId, s]));
  return (
    <>
      <PageHeader title={c.title} subtitle={c.guestHint} />
      <form className="mb-4 flex max-w-lg gap-2">
        <Input name="q" defaultValue={q} placeholder={c.searchPlaceholder} />
        <Button variant="dark">{d.common.search}</Button>
      </form>
      <Card>
        <Table>
          <THead><tr><Th>{d.admin.common.name}</Th><Th>{c.email}</Th><Th>{c.role}</Th><Th>{c.joined}</Th><Th className="text-end">{c.orders}</Th><Th className="text-end">{c.spent}</Th><Th>{c.lastOrder}</Th><Th className="text-end">{d.admin.common.actions}</Th></tr></THead>
          <tbody>
            {users.map((u) => {
              const s = byUser.get(u.id);
              return (
                <Tr key={u.id}>
                  <Td className="font-semibold">{u.firstName} {u.lastName} {!u.isActive && <Badge tone="danger">{c.disabled}</Badge>}<p className="text-xs font-normal text-muted" dir="ltr">{u.phone}</p></Td>
                  <Td><a href={`mailto:${u.email}`} className="hover:text-brand">{u.email}</a></Td>
                  <Td><Badge tone={u.role === "ADMIN" ? "brand" : "neutral"}>{u.role}</Badge></Td>
                  <Td className="whitespace-nowrap">{dateTime(u.createdAt, locale)}</Td>
                  <Td className="text-end tabular">{s?._count ? <Link className="text-brand hover:underline" href={`/admin/orders?q=${encodeURIComponent(u.email)}`}>{s._count}</Link> : 0}</Td>
                  <Td className="text-end tabular whitespace-nowrap">{formatPrice(num(s?._sum.total ?? 0), locale)}</Td>
                  <Td className="whitespace-nowrap">{s?._max.createdAt ? dateTime(s._max.createdAt, locale) : "—"}</Td>
                  <Td className="text-end">
                    {u.id !== me.id && <ConfirmAction size="sm" variant="ghost" className={u.isActive ? "text-danger" : ""} action={toggleCustomerActive.bind(null, u.id)} message={`${u.isActive ? c.deactivate : c.activate} — ${u.email} ?`}>{u.isActive ? c.deactivate : c.activate}</ConfirmAction>}
                  </Td>
                </Tr>
              );
            })}
            {users.length === 0 && <Tr><Td colSpan={8} className="py-8 text-center text-muted">{d.admin.common.empty}</Td></Tr>}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
