"use client";
import { useActionState, useState } from "react";
import { saveSupplier } from "@/app/admin/actions/suppliers";
import { useI18n } from "@/lib/i18n/client";
import { Field, Input, Select, Textarea, Checkbox } from "@/components/ui/form";
import { Alert, Card, CardHeader } from "@/components/ui/misc";
import { SubmitButton } from "./ui";
import { STF_TEMPLATE } from "@/lib/suppliers/connectors/stf-template";

type Supplier = {
  id: string; name: string; code: string; websiteUrl: string | null; contactName: string | null; contactEmail: string | null; contactPhone: string | null;
  notes: string | null; status: string; reliabilityScore: number; defaultDeliveryDays: number; syncFrequencyMinutes: number;
  connector: { type: string; endpointUrl: string | null; config: unknown; hasCredentials: boolean } | null;
};

const TEMPLATES: Record<string, object> = {
  REST_API: { auth: "bearer", catalogPath: "/v1/products", itemsPath: "data", pageParam: "page", pageSizeParam: "per_page", pageSize: 200, availabilityPath: "/v1/stock?skus={skus}", mapping: { sku: "sku", name: "name", price: "price", stock: "stock", brand: "brand", manufacturerRef: "mpn", oem: "oem", ean: "ean", deliveryDays: "delivery_days" } },
  CSV_FEED: { auth: "none", delimiter: ";", oemSeparator: "|", fullSnapshot: true, mapping: { sku: "reference", name: "designation", price: "prix_achat", stock: "stock", brand: "marque", manufacturerRef: "ref_fabricant", oem: "ref_oem", ean: "ean" } },
  XML_FEED: { auth: "basic", itemPath: "catalog.item", fullSnapshot: true, mapping: { sku: "sku", name: "name", price: "price", stock: "qty", brand: "brand", manufacturerRef: "mpn", oem: "oem" } },
  DATABASE_IMPORT: { delimiter: ";", fullSnapshot: true, mapping: { sku: "reference", name: "designation", price: "prix_achat", stock: "stock", brand: "marque", manufacturerRef: "ref_fabricant", oem: "ref_oem" } },
  MANUAL: { mapping: {} },
  DEMO: { demoProfile: "alpha" },
};

export function SupplierForm({ supplier }: { supplier?: Supplier }) {
  const { d } = useI18n();
  const s = d.admin.suppliers;
  const [state, action] = useActionState(saveSupplier, undefined);
  const [type, setType] = useState(supplier?.connector?.type ?? "CSV_FEED");
  const [config, setConfig] = useState(JSON.stringify(supplier?.connector?.config ?? TEMPLATES.CSV_FEED, null, 2));
  return (
    <form action={action} className="space-y-6">
      {supplier && <input type="hidden" name="id" value={supplier.id} />}
      {state?.error && <Alert tone="danger">{state.error}</Alert>}
      {state?.ok && <Alert tone="success">{d.common.saved}</Alert>}
      <Card>
        <CardHeader title={s.name} />
        <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
          <Field label={s.name}><Input name="name" required defaultValue={supplier?.name} /></Field>
          <Field label={s.code}><Input name="code" required defaultValue={supplier?.code} pattern="[A-Za-z0-9_\-]+" dir="ltr" /></Field>
          <Field label={s.website}><Input name="websiteUrl" type="url" defaultValue={supplier?.websiteUrl ?? ""} dir="ltr" placeholder="https://" /></Field>
          <Field label={s.contactName}><Input name="contactName" defaultValue={supplier?.contactName ?? ""} /></Field>
          <Field label={s.contactEmail}><Input name="contactEmail" type="email" defaultValue={supplier?.contactEmail ?? ""} dir="ltr" /></Field>
          <Field label={s.contactPhone}><Input name="contactPhone" defaultValue={supplier?.contactPhone ?? ""} dir="ltr" /></Field>
          <Field label={s.status}>
            <Select name="status" defaultValue={supplier?.status ?? "ACTIVE"}>
              {(["ACTIVE", "PAUSED", "DISABLED"] as const).map((v) => <option key={v} value={v}>{s.supplierStatus[v]}</option>)}
            </Select>
          </Field>
          <Field label={s.reliability}><Input name="reliabilityScore" type="number" min={0} max={100} defaultValue={supplier?.reliabilityScore ?? 80} /></Field>
          <Field label={s.deliveryDays}><Input name="defaultDeliveryDays" type="number" min={0} max={90} defaultValue={supplier?.defaultDeliveryDays ?? 3} /></Field>
          <Field label={s.syncFrequency} hint="0 = manuel"><Input name="syncFrequencyMinutes" type="number" min={0} defaultValue={supplier?.syncFrequencyMinutes ?? 360} /></Field>
          <Field label={s.notes} className="sm:col-span-2"><Textarea name="notes" defaultValue={supplier?.notes ?? ""} className="min-h-10" /></Field>
        </div>
      </Card>
      <Card>
        <CardHeader title={s.connectionType} subtitle={s.authorizedOnly} />
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label={s.connectionType}>
            <Select name="connectorType" value={type} onChange={(e) => { setType(e.target.value); if (!supplier) setConfig(JSON.stringify(TEMPLATES[e.target.value] ?? {}, null, 2)); }}>
              {(Object.keys(s.connectorType) as (keyof typeof s.connectorType)[]).map((k) => <option key={k} value={k}>{s.connectorType[k]}</option>)}
            </Select>
          </Field>
          <Field label={s.endpoint}><Input name="endpointUrl" type="url" defaultValue={supplier?.connector?.endpointUrl ?? ""} dir="ltr" placeholder="https://api.fournisseur.tn/" disabled={type === "DEMO" || type === "DATABASE_IMPORT" || type === "MANUAL"} /></Field>
          {type === "REST_API" && (
            <div className="sm:col-span-2 text-xs text-muted">
              <button type="button" className="font-semibold text-brand hover:underline" onClick={() => { if (!config.includes('"stf_b2b"')) setConfig(JSON.stringify(STF_TEMPLATE, null, 2)); }}>{s.stfTemplate}</button>
              <p>{s.stfTemplateHint}</p>
            </div>
          )}
          <Field label={s.config} hint={s.configHint} className="sm:col-span-2">
            <Textarea name="config" value={config} onChange={(e) => setConfig(e.target.value)} className="min-h-56 font-mono text-xs" dir="ltr" spellCheck={false} />
          </Field>
        </div>
      </Card>
      <Card>
        <CardHeader title={s.credentials} subtitle={s.credentialsHint} />
        <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <p className="text-sm sm:col-span-2 lg:col-span-4">{supplier?.connector?.hasCredentials ? `🔒 ${s.credentialsStored}` : s.credentialsNone}</p>
          <Field label={s.apiKey}><Input name="cred_apiKey" type="password" autoComplete="off" dir="ltr" /></Field>
          <Field label="Token"><Input name="cred_token" type="password" autoComplete="off" dir="ltr" /></Field>
          <Field label={s.username}><Input name="cred_username" autoComplete="off" dir="ltr" /></Field>
          <Field label={s.password}><Input name="cred_password" type="password" autoComplete="new-password" dir="ltr" /></Field>
          {supplier?.connector?.hasCredentials && <Checkbox name="clearCredentials" label={s.clearCredentials} />}
        </div>
      </Card>
      <SubmitButton size="lg">{d.admin.common.saveChanges}</SubmitButton>
    </form>
  );
}
