import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { db } from "@/lib/db";
import { num } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { saveDeliveryMethod, savePaymentMethod, saveSourcingSettings, saveStoreSettings, setDemoMode } from "@/app/admin/actions/settings";
import { Alert, Badge, Card, CardHeader } from "@/components/ui/misc";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/form";
import { PageHeader } from "@/components/admin/page-header";
import { ActionButton, SubmitButton } from "@/components/admin/ui";

export default async function AdminSettings() {
  await requireAdmin();
  const { d } = await getI18n();
  const s = d.admin.settings;
  const [settings, payments, deliveries, demo] = await Promise.all([
    getSettings(),
    db.paymentMethod.findMany({ orderBy: { sortOrder: "asc" } }),
    db.deliveryMethod.findMany({ orderBy: { sortOrder: "asc" } }),
    db.setting.findUnique({ where: { key: "demoMode" } }),
  ]);
  const demoOn = demo?.value === true;
  const w = settings.selectionWeights;
  return (
    <>
      <PageHeader title={s.title} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="xl:col-span-2">
          <CardHeader title={s.payments} />
          <div className="space-y-4 p-4">
            <Alert tone="info">{s.paymentsHint}</Alert>
            {payments.map((p) => (
              <form key={p.id} action={savePaymentMethod} className="rounded-md border border-border p-4">
                <input type="hidden" name="id" value={p.id} />
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold"><span className="font-mono text-xs text-muted">{p.code}</span> {p.nameFr}</p>
                  <Badge tone={p.isActive ? "success" : "neutral"}>{p.isActive ? d.admin.common.active : d.admin.common.inactive}</Badge>
                </div>
                <div className="grid gap-3 md:grid-cols-3">
                  <Field label={d.admin.catalog.nameFr}><Input name="nameFr" defaultValue={p.nameFr} required /></Field>
                  <Field label={d.admin.catalog.nameAr}><Input name="nameAr" defaultValue={p.nameAr} required dir="rtl" /></Field>
                  <Field label={d.admin.catalog.nameEn}><Input name="nameEn" defaultValue={p.nameEn} required /></Field>
                  <Field label={`${s.instructions} (FR)`}><Textarea name="instructionsFr" defaultValue={p.instructionsFr ?? ""} className="min-h-16" /></Field>
                  <Field label={`${s.instructions} (AR)`}><Textarea name="instructionsAr" defaultValue={p.instructionsAr ?? ""} className="min-h-16" dir="rtl" /></Field>
                  <Field label={`${s.instructions} (EN)`}><Textarea name="instructionsEn" defaultValue={p.instructionsEn ?? ""} className="min-h-16" /></Field>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-4">
                  <Checkbox name="isActive" defaultChecked={p.isActive} label={d.admin.common.active} />
                  <label className="flex items-center gap-2 text-sm">{s.sortOrder}<Input name="sortOrder" type="number" min={0} defaultValue={p.sortOrder} className="w-20" /></label>
                  <SubmitButton size="sm" variant="dark">{d.common.save}</SubmitButton>
                </div>
              </form>
            ))}
          </div>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader title={s.delivery} />
          <div className="space-y-4 p-4">
            {deliveries.map((m) => (
              <form key={m.id} action={saveDeliveryMethod} className="rounded-md border border-border p-4">
                <input type="hidden" name="id" value={m.id} />
                <p className="mb-3 font-semibold"><span className="font-mono text-xs text-muted">{m.code}</span> {m.nameFr}</p>
                <div className="grid gap-3 md:grid-cols-3">
                  <Field label={d.admin.catalog.nameFr}><Input name="nameFr" defaultValue={m.nameFr} required /></Field>
                  <Field label={d.admin.catalog.nameAr}><Input name="nameAr" defaultValue={m.nameAr} required dir="rtl" /></Field>
                  <Field label={d.admin.catalog.nameEn}><Input name="nameEn" defaultValue={m.nameEn} required /></Field>
                  <Field label={s.deliveryPrice}><Input name="price" type="number" step="0.001" min={0} defaultValue={num(m.price)} required /></Field>
                  <Field label={s.freeAbove}><Input name="freeAbove" type="number" step="0.001" min={0} defaultValue={m.freeAbove === null ? "" : num(m.freeAbove)} /></Field>
                  <Field label={s.extraDays}>
                    <div className="flex gap-2"><Input name="extraDaysMin" type="number" min={0} defaultValue={m.extraDaysMin} /><Input name="extraDaysMax" type="number" min={0} defaultValue={m.extraDaysMax} /></div>
                  </Field>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-4">
                  <Checkbox name="isActive" defaultChecked={m.isActive} label={d.admin.common.active} />
                  <label className="flex items-center gap-2 text-sm">{s.sortOrder}<Input name="sortOrder" type="number" min={0} defaultValue={m.sortOrder} className="w-20" /></label>
                  <SubmitButton size="sm" variant="dark">{d.common.save}</SubmitButton>
                </div>
              </form>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title={s.selection} subtitle={s.selectionHint} />
          <form action={saveSourcingSettings} className="space-y-4 p-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Field label={s.weightPrice}><Input name="price" type="number" min={0} max={100} defaultValue={w.price} /></Field>
              <Field label={s.weightStock}><Input name="stock" type="number" min={0} max={100} defaultValue={w.stock} /></Field>
              <Field label={s.weightDelivery}><Input name="delivery" type="number" min={0} max={100} defaultValue={w.delivery} /></Field>
              <Field label={s.weightReliability}><Input name="reliability" type="number" min={0} max={100} defaultValue={w.reliability} /></Field>
              <Field label={s.weightFreshness}><Input name="freshness" type="number" min={0} max={100} defaultValue={w.freshness} /></Field>
            </div>
            <h3 className="pt-2 font-semibold">{s.freshness}</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={s.staleAfterHours}><Input name="staleAfterHours" type="number" min={1} defaultValue={settings.staleAfterHours} /></Field>
              <Field label={s.limitedStockThreshold}><Input name="limitedStockThreshold" type="number" min={0} defaultValue={settings.limitedStockThreshold} /></Field>
            </div>
            <p className="text-xs text-muted">{s.freshnessHint}</p>
            <SubmitButton size="sm" variant="dark">{d.common.save}</SubmitButton>
          </form>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title={s.store} />
            <form action={saveStoreSettings} className="space-y-3 p-4">
              <Field label={s.contactPhone}><Input name="phone" defaultValue={settings.store.phone} required dir="ltr" /></Field>
              <Field label={s.contactEmail}><Input name="email" type="email" defaultValue={settings.store.email} required dir="ltr" /></Field>
              <Field label={s.contactAddress}><Input name="address" defaultValue={settings.store.address} required /></Field>
              <SubmitButton size="sm" variant="dark">{d.common.save}</SubmitButton>
            </form>
          </Card>
          <Card>
            <CardHeader title={s.demoMode} action={<Badge tone={demoOn ? "warning" : "neutral"}>{demoOn ? d.admin.common.active : d.admin.common.inactive}</Badge>} />
            <div className="space-y-3 p-4">
              <p className="text-sm text-muted">{s.demoModeHint}</p>
              <ActionButton size="sm" variant="outline" action={setDemoMode.bind(null, !demoOn)}>{demoOn ? s.demoOff : s.demoOn}</ActionButton>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
