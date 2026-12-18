import { Trash2 } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { db } from "@/lib/db";
import { num } from "@/lib/money";
import { loadRules } from "@/lib/pricing/service";
import { deleteRule, saveRule, toggleRule } from "@/app/admin/actions/pricing";
import { Alert, Badge, Card, CardHeader } from "@/components/ui/misc";
import { Input, Select } from "@/components/ui/form";
import { PageHeader } from "@/components/admin/page-header";
import { ActionButton, ConfirmAction, SubmitButton } from "@/components/admin/ui";
import { PricingSimulator } from "@/components/admin/pricing-simulator";
import { RecomputeButton } from "@/components/admin/recompute-button";

export default async function PricingPage() {
  await requireAdmin();
  const { d } = await getI18n();
  const t = d.admin.pricing;
  const [rules, categories, brands, products, simRules] = await Promise.all([
    db.pricingRule.findMany({ orderBy: [{ scope: "asc" }, { name: "asc" }], include: { category: true, partBrand: true, product: { select: { nameFr: true } } } }),
    db.category.findMany({ orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }], include: { parent: true } }),
    db.partBrand.findMany({ orderBy: { name: "asc" } }),
    db.product.findMany({ where: { status: { not: "PENDING_REVIEW" } }, orderBy: { nameFr: "asc" }, select: { id: true, nameFr: true, references: { where: { type: "MANUFACTURER" }, take: 1 } }, take: 1000 }),
    loadRules(),
  ]);

  const ruleFields = (r?: (typeof rules)[number]) => (
    <>
      {r && <input type="hidden" name="id" value={r.id} />}
      <Input name="name" defaultValue={r?.name} required placeholder={d.admin.common.name} className="w-40" aria-label={d.admin.common.name} />
      <Select name="scope" defaultValue={r?.scope ?? "CATEGORY"} className="w-32" aria-label={t.scopeLabel}>
        {(["GLOBAL", "CATEGORY", "BRAND", "PRODUCT"] as const).map((s) => <option key={s} value={s}>{t.scope[s]}</option>)}
      </Select>
      <Select name="categoryId" defaultValue={r?.categoryId ?? ""} className="w-44" aria-label={t.scope.CATEGORY}>
        <option value="">{t.scope.CATEGORY}…</option>
        {categories.map((c) => <option key={c.id} value={c.id}>{c.parent ? `› ${c.nameFr}` : c.nameFr}</option>)}
      </Select>
      <Select name="partBrandId" defaultValue={r?.partBrandId ?? ""} className="w-36" aria-label={t.scope.BRAND}>
        <option value="">{t.scope.BRAND}…</option>
        {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
      </Select>
      <Select name="productId" defaultValue={r?.productId ?? ""} className="w-44" aria-label={t.scope.PRODUCT}>
        <option value="">{t.scope.PRODUCT}…</option>
        {products.map((p) => <option key={p.id} value={p.id}>{p.nameFr} {p.references[0]?.value ?? ""}</option>)}
      </Select>
      <label className="text-xs text-muted">{t.markupPercent}<Input name="markupPercent" type="number" step="0.01" defaultValue={r ? num(r.markupPercent) : 25} className="w-24" /></label>
      <label className="text-xs text-muted">{t.fixedMarkup}<Input name="fixedMarkup" type="number" step="0.001" min={0} defaultValue={r ? num(r.fixedMarkup) : 0} className="w-24" /></label>
      <label className="text-xs text-muted">{t.minMargin}<Input name="minMarginPercent" type="number" step="0.01" min={0} max={99} defaultValue={r?.minMarginPercent !== null && r?.minMarginPercent !== undefined ? num(r.minMarginPercent) : ""} className="w-24" /></label>
      <label className="text-xs text-muted">{t.minProfit}<Input name="minProfitAmount" type="number" step="0.001" min={0} defaultValue={r?.minProfitAmount ? num(r.minProfitAmount) : ""} className="w-24" /></label>
      <label className="text-xs text-muted">{t.roundTo}<Input name="roundTo" type="number" step="0.001" min={0} defaultValue={r?.roundTo ? num(r.roundTo) : ""} className="w-20" /></label>
    </>
  );

  return (
    <>
      <PageHeader title={t.title} subtitle={t.priority} actions={<RecomputeButton />} />
      <Card className="mb-6">
        <CardHeader title={t.simulator} />
        <div className="p-5"><PricingSimulator rules={simRules} /></div>
      </Card>
      <Card className="mb-6">
        <CardHeader title={t.rules} subtitle={d.admin.internalOnly} />
        <ul className="divide-y divide-border">
          {rules.map((r) => (
            <li key={r.id} className={`p-4 ${r.isActive ? "" : "opacity-60"}`}>
              <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
                <Badge tone="brand">{t.scope[r.scope]}</Badge>
                <b>{r.name}</b>
                <span className="text-muted">{r.category?.nameFr ?? r.partBrand?.name ?? r.product?.nameFr ?? ""}</span>
                {!r.isActive && <Badge>{d.admin.common.inactive}</Badge>}
                <span className="ms-auto flex gap-1">
                  <ActionButton size="sm" variant="ghost" action={toggleRule.bind(null, r.id)}>{r.isActive ? d.admin.common.inactive : d.admin.common.active}</ActionButton>
                  <ConfirmAction size="sm" variant="ghost" action={deleteRule.bind(null, r.id)} aria-label={d.common.delete}><Trash2 className="h-4 w-4" /></ConfirmAction>
                </span>
              </div>
              <form action={saveRule} className="flex flex-wrap items-end gap-2">
                {ruleFields(r)}
                <SubmitButton size="sm" variant="dark">{d.common.save}</SubmitButton>
              </form>
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <CardHeader title={t.addRule} />
        <form action={saveRule} className="flex flex-wrap items-end gap-2 p-4">
          {ruleFields()}
          <SubmitButton size="sm">{d.common.add}</SubmitButton>
        </form>
        <Alert tone="info" className="m-4 mt-0">{t.priority}</Alert>
      </Card>
    </>
  );
}
