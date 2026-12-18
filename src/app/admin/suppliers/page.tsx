import Link from "next/link";
import { Plus } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { db } from "@/lib/db";
import { relative } from "@/lib/admin-format";
import { Badge, Card } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/admin/page-header";
import { Table, THead, Th, Td, Tr } from "@/components/admin/table";

export default async function SuppliersPage() {
  await requireAdmin();
  const { d, locale } = await getI18n();
  const s = d.admin.suppliers;
  const suppliers = await db.supplier.findMany({
    orderBy: { name: "asc" },
    include: { connector: { select: { type: true, connectionStatus: true, credentialsEnc: true } }, _count: { select: { offers: { where: { isAvailable: true } } } } },
  });
  return (
    <>
      <PageHeader title={s.title} subtitle={s.authorizedOnly} actions={<ButtonLink href="/admin/suppliers/new"><Plus className="h-4 w-4" />{s.add}</ButtonLink>} />
      <Card>
        <Table>
          <THead><tr><Th>{s.name}</Th><Th>{s.connectionType}</Th><Th>{s.status}</Th><Th>{s.connection}</Th><Th>{s.offers}</Th><Th>{s.reliability}</Th><Th>{s.lastSync}</Th></tr></THead>
          <tbody>
            {suppliers.map((x) => (
              <Tr key={x.id}>
                <Td>
                  <Link href={`/admin/suppliers/${x.id}`} className="font-semibold hover:text-brand">{x.name}</Link> {x.isDemo && <Badge tone="brand">{d.admin.common.demo}</Badge>}
                  <p className="font-mono text-xs text-muted">{x.code}</p>
                </Td>
                <Td className="text-xs">{x.connector ? s.connectorType[x.connector.type] : "—"}{x.connector?.credentialsEnc ? " 🔒" : ""}</Td>
                <Td><Badge tone={x.status === "ACTIVE" ? "success" : x.status === "PAUSED" ? "warning" : "neutral"}>{s.supplierStatus[x.status]}</Badge></Td>
                <Td><Badge tone={x.connector?.connectionStatus === "OK" ? "success" : x.connector?.connectionStatus === "ERROR" ? "danger" : "neutral"}>{s.connectionStatus[x.connector?.connectionStatus ?? "UNTESTED"]}</Badge></Td>
                <Td className="tabular">{x._count.offers}</Td>
                <Td className="tabular">{x.reliabilityScore}</Td>
                <Td className="whitespace-nowrap text-muted">{relative(x.lastSyncAt, locale)}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
