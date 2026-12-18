"use client";
import { useActionState } from "react";
import { attachOffer, updateProduct } from "@/app/admin/actions/products";
import { useI18n } from "@/lib/i18n/client";
import { Field, Input, Select, Textarea, Checkbox } from "@/components/ui/form";
import { Alert, Card, CardHeader } from "@/components/ui/misc";
import { SubmitButton } from "./ui";

type Opt = { id: string; label: string };
type P = {
  id: string; nameFr: string; nameAr: string | null; nameEn: string | null; descriptionFr: string | null; descriptionAr: string | null; descriptionEn: string | null;
  categoryId: string | null; partBrandId: string | null; condition: string; status: string; isFeatured: boolean; images: string[]; specs: { key: string; value: string }[];
  priceOverride: string; promoPrice: string; promoStartsAt: string; promoEndsAt: string;
};

export function ProductForm({ p, categories, brands, pricingInfo }: { p: P; categories: Opt[]; brands: Opt[]; pricingInfo: React.ReactNode }) {
  const { d } = useI18n();
  const t = d.admin.products;
  const [state, action] = useActionState(updateProduct, undefined);
  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="id" value={p.id} />
      {state?.error && <Alert tone="danger">{state.error}</Alert>}
      {state?.ok && <Alert tone="success">{d.common.saved}</Alert>}
      <Card>
        <CardHeader title={t.edit} />
        <div className="grid gap-4 p-5 sm:grid-cols-3">
          <Field label={t.nameFr}><Input name="nameFr" defaultValue={p.nameFr} required /></Field>
          <Field label={t.nameAr}><Input name="nameAr" defaultValue={p.nameAr ?? ""} dir="rtl" /></Field>
          <Field label={t.nameEn}><Input name="nameEn" defaultValue={p.nameEn ?? ""} dir="ltr" /></Field>
          <Field label={t.descFr}><Textarea name="descriptionFr" defaultValue={p.descriptionFr ?? ""} /></Field>
          <Field label={t.descAr}><Textarea name="descriptionAr" defaultValue={p.descriptionAr ?? ""} dir="rtl" /></Field>
          <Field label={t.descEn}><Textarea name="descriptionEn" defaultValue={p.descriptionEn ?? ""} dir="ltr" /></Field>
          <Field label={t.category}>
            <Select name="categoryId" defaultValue={p.categoryId ?? ""}><option value="">—</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</Select>
          </Field>
          <Field label={t.partBrand}>
            <Select name="partBrandId" defaultValue={p.partBrandId ?? ""}><option value="">—</option>{brands.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</Select>
          </Field>
          <Field label={t.condition}>
            <Select name="condition" defaultValue={p.condition}>{(["NEW", "USED", "REFURBISHED"] as const).map((c) => <option key={c} value={c}>{d.catalog[`condition_${c}`]}</option>)}</Select>
          </Field>
          <Field label={t.status}>
            <Select name="status" defaultValue={p.status}>{(["ACTIVE", "HIDDEN", "PENDING_REVIEW"] as const).map((s) => <option key={s} value={s}>{t.statusLabel[s]}</option>)}</Select>
          </Field>
          <Checkbox name="isFeatured" defaultChecked={p.isFeatured} label={t.featured} className="self-end pb-2" />
          <div />
          <Field label={t.images} className="sm:col-span-3"><Textarea name="images" defaultValue={p.images.join("\n")} dir="ltr" className="min-h-16 font-mono text-xs" placeholder="https://…" /></Field>
          <Field label={t.specs} className="sm:col-span-3"><Textarea name="specs" defaultValue={p.specs.map((s) => `${s.key} = ${s.value}`).join("\n")} className="font-mono text-xs" /></Field>
        </div>
      </Card>
      <Card>
        <CardHeader title={t.pricing} subtitle={d.admin.internalOnly} />
        <div className="grid gap-4 p-5 sm:grid-cols-4">
          <div className="sm:col-span-4">{pricingInfo}</div>
          <Field label={t.priceOverride}><Input name="priceOverride" type="number" step="0.001" min="0" defaultValue={p.priceOverride} /></Field>
          <Field label={t.promoPrice}><Input name="promoPrice" type="number" step="0.001" min="0" defaultValue={p.promoPrice} /></Field>
          <Field label={t.promoStart}><Input name="promoStartsAt" type="date" defaultValue={p.promoStartsAt} /></Field>
          <Field label={t.promoEnd}><Input name="promoEndsAt" type="date" defaultValue={p.promoEndsAt} /></Field>
        </div>
      </Card>
      <SubmitButton size="lg">{d.admin.common.saveChanges}</SubmitButton>
    </form>
  );
}

export function AttachOfferForm({ productId }: { productId: string }) {
  const { d } = useI18n();
  const [state, action] = useActionState(attachOffer, undefined);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="productId" value={productId} />
      <Input name="sku" placeholder="SKU fournisseur (ex. GAMMA-NEW-001)" className="w-72" dir="ltr" required />
      <SubmitButton variant="outline" size="sm">{d.admin.products.assignOffer}</SubmitButton>
      {state?.error && <span className="text-sm text-danger">{state.error}</span>}
      {state?.ok && <span className="text-sm text-success">{d.common.saved}</span>}
    </form>
  );
}
