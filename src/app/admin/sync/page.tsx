import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { dateTime, relative } from "@/lib/admin-format";
import { getConnector } from "@/lib/suppliers/connectors";
import { Alert, Badge, Card, CardHeader, Stat } from "@/components/ui/misc";
import { PageHeader } from "@/components/admin/page-header";
import { Table, THead, Th, Td, Tr } from "@/components/admin/table";
import { AutoRefresh, SyncAllButton, SyncNowButton } from "@/components/admin/sync-buttons";

const tone = { SUCCEEDED: "success", PARTIAL: "warning", FAILED: "danger", RUNNING: "info", QUEUED: "neutral" } as const;

export default async function SyncPage() {
  await requireAdmin();
  const { d, locale } = await getI18n();
  const s = d.admin.sync;
  const settings = await getSettings();
  const staleBefore = new Date(Date.now() - settings.staleAfterHours * 3600_000);
  const [suppliers, logs, activeJobs, staleCount, unavailableCount] = await Promise.all([
    db.supplier.findMany({
      orderBy: { name: "asc" },
      include: {
        connector: { select: { type: true, connectionStatus: true, lastTestMessage: true } },
        syncLogs: { orderBy: { startedAt: "desc" }, take: 1 },
        syncJobs: { where: { status: { in: ["QUEUED", "RUNNING"] } }, take: 1 },
      },
    }),
    db.syncLog.findMany({ orderBy: { startedAt: "desc" }, take: 40, include: { supplier: { select: { name: true } } } }),
    db.syncJob.count({ where: { status: { in: ["QUEUED", "RUNNING"] } } }),
    db.supplierOffer.count({ where: { isAvailable: true, stockUpdatedAt: { lt: staleBefore } } }),
    db.supplierOffer.count({ where: { isAvailable: false } }),
  ]);
  const totals = logs.slice(0, suppliers.length);

  return (
    <>
      <AutoRefresh active={activeJobs > 0} />
      <PageHeader title={s.title} subtitle={s.workerHint} actions={<SyncAllButton />} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={s.imported} value={totals.reduce((a, l) => a + l.imported, 0)} hint={s.lastSyncDate} />
        <Stat label={s.updated} value={totals.reduce((a, l) => a + l.updated, 0)} hint={s.lastSyncDate} />
        <Stat label={s.unavailable} value={unavailableCount} />
        <Stat label={d.admin.dashboard.staleOffers} value={staleCount} tone={staleCount ? "warning" : undefined} hint={`> ${settings.staleAfterHours} h`} />
      </div>
      {activeJobs > 0 && <Alert tone="info" className="mb-4">{activeJobs} × {s.jobStatus.RUNNING} / {s.jobStatus.QUEUED}…</Alert>}
      <Card className="mb-6">
        <CardHeader title={d.admin.nav.suppliers} />
        <Table>
          <THead><tr><Th>{d.admin.sourcing.supplier}</Th><Th>{d.admin.suppliers.connection}</Th><Th>{s.lastSyncDate}</Th><Th>{s.nextRun}</Th><Th>{s.imported}/{s.updated}</Th><Th>{s.unavailable}</Th><Th>{s.errors}</Th><Th /></tr></THead>
          <tbody>
            {suppliers.map((x) => {
              const log = x.syncLogs[0];
              const job = x.syncJobs[0];
              const remote = x.connector ? getConnector(x.connector.type).capabilities.remoteFetch : false;
              const next = remote && x.status === "ACTIVE" && x.syncFrequencyMinutes > 0 ? new Date((x.lastSyncAt?.getTime() ?? Date.now()) + x.syncFrequencyMinutes * 60_000) : null;
              return (
                <Tr key={x.id}>
                  <Td><Link href={`/admin/suppliers/${x.id}`} className="font-semibold hover:text-brand">{x.name}</Link><p className="text-xs text-muted">{x.connector ? d.admin.suppliers.connectorType[x.connector.type] : "—"}</p></Td>
                  <Td><Badge tone={x.connector?.connectionStatus === "OK" ? "success" : x.connector?.connectionStatus === "ERROR" ? "danger" : "neutral"}>{d.admin.suppliers.connectionStatus[x.connector?.connectionStatus ?? "UNTESTED"]}</Badge></Td>
                  <Td className="whitespace-nowrap">{relative(x.lastSyncAt, locale)} {job ? <Badge tone="info">{s.jobStatus[job.status]}</Badge> : log && <Badge tone={tone[log.status]}>{s.jobStatus[log.status]}</Badge>}</Td>
                  <Td className="whitespace-nowrap text-muted">{next ? relative(next, locale) : "—"}</Td>
                  <Td className="tabular">{log ? `${log.imported} / ${log.updated}` : "—"}</Td>
                  <Td className="tabular">{log?.unavailable ?? "—"}</Td>
                  <Td className="tabular">{log?.errorCount ? <span className="font-semibold text-danger">{log.errorCount}</span> : log ? 0 : "—"}</Td>
                  <Td>{remote && x.status !== "DISABLED" && <SyncNowButton id={x.id} />}</Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
      </Card>
      <Card>
        <CardHeader title={s.history} />
        <Table>
          <THead><tr><Th>{s.lastSyncDate}</Th><Th>{d.admin.sourcing.supplier}</Th><Th>{d.admin.common.status}</Th><Th>{s.received}</Th><Th>{s.imported}</Th><Th>{s.updated}</Th><Th>{s.unavailable}</Th><Th>{s.newProducts}</Th><Th>{s.errors}</Th><Th>{s.duration}</Th></tr></THead>
          <tbody>
            {logs.map((l) => {
              const errs = (Array.isArray(l.errors) ? l.errors : []) as { sku?: string; message: string }[];
              return (
                <Tr key={l.id}>
                  <Td className="whitespace-nowrap">{dateTime(l.startedAt, locale)}<p className="text-xs text-muted">{s.trigger[l.trigger]}</p></Td>
                  <Td>{l.supplier.name}</Td>
                  <Td><Badge tone={tone[l.status]}>{s.jobStatus[l.status]}</Badge></Td>
                  <Td className="tabular">{l.received}</Td>
                  <Td className="tabular">{l.imported}</Td>
                  <Td className="tabular">{l.updated}</Td>
                  <Td className="tabular">{l.unavailable}</Td>
                  <Td className="tabular">{l.newProducts}</Td>
                  <Td>
                    {l.errorCount > 0 || l.message ? (
                      <details>
                        <summary className="cursor-pointer font-semibold text-danger">{l.errorCount}</summary>
                        <ul className="mt-1 max-w-sm space-y-0.5 text-xs text-muted">
                          {l.message && <li className="text-danger">{l.message}</li>}
                          {errs.slice(0, 20).map((e, i) => <li key={i}>{e.sku ? `${e.sku}: ` : ""}{e.message}</li>)}
                        </ul>
                      </details>
                    ) : 0}
                  </Td>
                  <Td className="tabular text-muted">{l.finishedAt ? `${((l.finishedAt.getTime() - l.startedAt.getTime()) / 1000).toFixed(1)} s` : "…"}</Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
