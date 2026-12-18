import Link from "next/link";
import { Pencil, Plus } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { db } from "@/lib/db";
import type { Dictionary } from "@/lib/i18n/types";
import {
  deleteCategory, deleteVehicleEntity, saveCategory, saveEngine, savePartBrand, saveVehicleBrand, saveVehicleModel, toggleCategory, togglePartBrand,
} from "@/app/admin/actions/catalog";
import { Alert, Badge, Card, CardHeader } from "@/components/ui/misc";
import { Checkbox, Field, Input, Select } from "@/components/ui/form";
import { buttonClass } from "@/components/ui/button";
import { PageHeader } from "@/components/admin/page-header";
import { Table, THead, Th, Td, Tr } from "@/components/admin/table";
import { ActionButton, ConfirmAction, SubmitButton } from "@/components/admin/ui";
import { CategoryIcon, CATEGORY_ICON_KEYS } from "@/components/brand/category-icon";
import { cn } from "@/lib/utils";

type Tab = "categories" | "brands" | "vehicles";
const FUELS = ["PETROL", "DIESEL", "HYBRID", "ELECTRIC", "LPG"] as const;

/** Inline editor revealed with <details>, no client JS needed. */
function Editor({ label, children, open }: { label: React.ReactNode; children: React.ReactNode; open?: boolean }) {
  return (
    <details className="group" open={open}>
      <summary className={cn(buttonClass("ghost", "sm"), "cursor-pointer list-none")}>{label}</summary>
      <div className="mt-2 rounded-md border border-border bg-subtle p-3">{children}</div>
    </details>
  );
}

export default async function AdminCatalog({ searchParams }: { searchParams: Promise<{ tab?: string; brand?: string; model?: string }> }) {
  await requireAdmin();
  const { d } = await getI18n();
  const c = d.admin.catalog;
  const sp = await searchParams;
  const tab: Tab = sp.tab === "brands" || sp.tab === "vehicles" ? sp.tab : "categories";
  const tabs: [Tab, string][] = [["categories", c.categories], ["brands", c.partBrands], ["vehicles", c.vehicles]];
  return (
    <>
      <PageHeader title={c.title} />
      <nav className="mb-4 flex gap-1">
        {tabs.map(([t, l]) => <Link key={t} href={`/admin/catalog?tab=${t}`} className={buttonClass(tab === t ? "dark" : "ghost", "sm")}>{l}</Link>)}
      </nav>
      <Alert tone="info" className="mb-4">{c.inUseHint}</Alert>
      {tab === "categories" && <Categories d={d} />}
      {tab === "brands" && <PartBrands d={d} />}
      {tab === "vehicles" && <Vehicles d={d} brandId={sp.brand} modelId={sp.model} />}
    </>
  );
}

async function Categories({ d }: { d: Dictionary }) {
  const c = d.admin.catalog;
  const all = await db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { nameFr: "asc" }], include: { _count: { select: { products: true } } } });
  const roots = all.filter((x) => !x.parentId);
  const form = (cat?: (typeof all)[number]) => (
    <form action={saveCategory} className="grid gap-3 sm:grid-cols-3">
      {cat && <input type="hidden" name="id" value={cat.id} />}
      <Field label={c.nameFr}><Input name="nameFr" defaultValue={cat?.nameFr} required /></Field>
      <Field label={c.nameAr}><Input name="nameAr" defaultValue={cat?.nameAr} required dir="rtl" /></Field>
      <Field label={c.nameEn}><Input name="nameEn" defaultValue={cat?.nameEn} required /></Field>
      <Field label={c.slug}><Input name="slug" defaultValue={cat?.slug} placeholder="auto" /></Field>
      <Field label={c.parent}>
        <Select name="parentId" defaultValue={cat?.parentId ?? ""}>
          <option value="">{c.root}</option>
          {roots.filter((r) => r.id !== cat?.id).map((r) => <option key={r.id} value={r.id}>{r.nameFr}</option>)}
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={c.icon}>
          <Select name="icon" defaultValue={cat?.icon ?? ""}>
            <option value="">—</option>
            {CATEGORY_ICON_KEYS.map((k) => <option key={k} value={k}>{k}</option>)}
          </Select>
        </Field>
        <Field label={c.sortOrder}><Input name="sortOrder" type="number" min={0} defaultValue={cat?.sortOrder ?? 0} /></Field>
      </div>
      <div className="sm:col-span-3"><SubmitButton size="sm" variant="dark">{d.common.save}</SubmitButton></div>
    </form>
  );
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title={<span className="flex items-center gap-2"><Plus className="h-4 w-4" />{c.addCategory}</span>} />
        <div className="p-4">{form()}</div>
      </Card>
      <Card>
        <ul className="divide-y divide-border">
          {roots.map((r) => (
            <li key={r.id} className="p-4">
              <Row d={d} cat={r} editor={form(r)} />
              <ul className="ms-8 mt-2 divide-y divide-border border-s border-border ps-4">
                {all.filter((s) => s.parentId === r.id).map((s) => <li key={s.id} className="py-2"><Row d={d} cat={s} editor={form(s)} /></li>)}
              </ul>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function Row({ d, cat, editor }: { d: Dictionary; cat: { id: string; nameFr: string; nameAr: string; nameEn: string; slug: string; icon: string | null; isActive: boolean; _count: { products: number } }; editor: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="flex min-w-0 items-center gap-3">
        {cat.icon && <CategoryIcon icon={cat.icon} className="h-5 w-5 text-brand" />}
        <div>
          <p className="font-semibold">{cat.nameFr} {!cat.isActive && <Badge tone="neutral">{d.admin.common.inactive}</Badge>}</p>
          <p className="text-xs text-muted">{cat.nameEn} · <span dir="rtl">{cat.nameAr}</span> · <span className="font-mono">/{cat.slug}</span> · {cat._count.products} {d.admin.nav.products.toLowerCase()}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-start gap-1">
        <Editor label={<><Pencil className="h-3.5 w-3.5" />{d.common.edit}</>}>{editor}</Editor>
        <ActionButton size="sm" variant="ghost" action={toggleCategory.bind(null, cat.id)}>{cat.isActive ? d.admin.customers.deactivate : d.admin.customers.activate}</ActionButton>
        {cat._count.products === 0 && <ConfirmAction size="sm" variant="ghost" className="text-danger" action={deleteCategory.bind(null, cat.id)}>{d.common.delete}</ConfirmAction>}
      </div>
    </div>
  );
}

async function PartBrands({ d }: { d: Dictionary }) {
  const c = d.admin.catalog;
  const brands = await db.partBrand.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { products: true } } } });
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title={c.addBrand} />
        <form action={savePartBrand} className="flex flex-wrap items-end gap-3 p-4">
          <Field label={d.admin.common.name} className="min-w-60 flex-1"><Input name="name" required /></Field>
          <SubmitButton variant="dark">{d.common.add}</SubmitButton>
        </form>
      </Card>
      <Card>
        <Table>
          <THead><tr><Th>{d.admin.common.name}</Th><Th>{d.admin.nav.products}</Th><Th>{d.admin.common.status}</Th><Th className="text-end">{d.admin.common.actions}</Th></tr></THead>
          <tbody>
            {brands.map((b) => (
              <Tr key={b.id}>
                <Td>
                  <Editor label={<span className="font-semibold">{b.name}</span>}>
                    <form action={savePartBrand} className="flex gap-2">
                      <input type="hidden" name="id" value={b.id} />
                      <Input name="name" defaultValue={b.name} required />
                      <SubmitButton size="sm" variant="dark">{d.common.save}</SubmitButton>
                    </form>
                  </Editor>
                </Td>
                <Td className="tabular">{b._count.products}</Td>
                <Td><Badge tone={b.isActive ? "success" : "neutral"}>{b.isActive ? d.admin.common.active : d.admin.common.inactive}</Badge></Td>
                <Td className="text-end"><ActionButton size="sm" variant="ghost" action={togglePartBrand.bind(null, b.id)}>{b.isActive ? d.admin.customers.deactivate : d.admin.customers.activate}</ActionButton></Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}

async function Vehicles({ d, brandId, modelId }: { d: Dictionary; brandId?: string; modelId?: string }) {
  const c = d.admin.catalog;
  const brands = await db.vehicleBrand.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { models: true } } } });
  const brand = brands.find((b) => b.id === brandId) ?? null;
  const models = brand ? await db.vehicleModel.findMany({ where: { brandId: brand.id }, orderBy: [{ name: "asc" }], include: { _count: { select: { engines: true } } } }) : [];
  const model = models.find((m) => m.id === modelId) ?? null;
  const engines = model ? await db.engine.findMany({ where: { modelId: model.id }, orderBy: [{ fuel: "asc" }, { name: "asc" }], include: { _count: { select: { compatibilities: true } } } }) : [];

  const brandForm = (b?: (typeof brands)[number]) => (
    <form action={saveVehicleBrand} className="grid gap-2">
      {b && <input type="hidden" name="id" value={b.id} />}
      <Input name="name" defaultValue={b?.name} placeholder={d.admin.common.name} required />
      <div className="flex items-center gap-3">
        <Input name="sortOrder" type="number" min={0} defaultValue={b?.sortOrder ?? 0} className="w-24" aria-label={c.sortOrder} />
        <Checkbox name="isPopular" defaultChecked={b?.isPopular} label={c.popular} />
      </div>
      <SubmitButton size="sm" variant="dark">{d.common.save}</SubmitButton>
    </form>
  );
  const modelForm = (m?: (typeof models)[number]) => brand && (
    <form action={saveVehicleModel} className="grid gap-2 sm:grid-cols-2">
      {m && <input type="hidden" name="id" value={m.id} />}
      <input type="hidden" name="brandId" value={brand.id} />
      <Field label={d.admin.common.name}><Input name="name" defaultValue={m?.name} required /></Field>
      <Field label={c.series}><Input name="series" defaultValue={m?.series ?? ""} /></Field>
      <Field label={c.yearFrom}><Input name="yearFrom" type="number" defaultValue={m?.yearFrom} required /></Field>
      <Field label={c.yearTo}><Input name="yearTo" type="number" defaultValue={m?.yearTo ?? ""} /></Field>
      <div className="sm:col-span-2"><SubmitButton size="sm" variant="dark">{d.common.save}</SubmitButton></div>
    </form>
  );
  const engineForm = (e?: (typeof engines)[number]) => model && (
    <form action={saveEngine} className="grid gap-2 sm:grid-cols-3">
      {e && <input type="hidden" name="id" value={e.id} />}
      <input type="hidden" name="modelId" value={model.id} />
      <Field label={c.engineName}><Input name="name" defaultValue={e?.name} required /></Field>
      <Field label={c.engineCode}><Input name="engineCode" defaultValue={e?.engineCode ?? ""} /></Field>
      <Field label={c.fuel}>
        <Select name="fuel" defaultValue={e?.fuel ?? "DIESEL"}>{FUELS.map((f) => <option key={f} value={f}>{d.vehicleSelector.fuel[f]}</option>)}</Select>
      </Field>
      <Field label={c.power}><Input name="powerHp" type="number" defaultValue={e?.powerHp ?? ""} /></Field>
      <Field label={c.displacement}><Input name="displacementCc" type="number" defaultValue={e?.displacementCc ?? ""} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label={c.yearFrom}><Input name="yearFrom" type="number" defaultValue={e?.yearFrom ?? model.yearFrom} required /></Field>
        <Field label={c.yearTo}><Input name="yearTo" type="number" defaultValue={e?.yearTo ?? ""} /></Field>
      </div>
      <div className="sm:col-span-3"><SubmitButton size="sm" variant="dark">{d.common.save}</SubmitButton></div>
    </form>
  );

  return (
    <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
      <Card className="self-start">
        <CardHeader title={c.vehicles} />
        <div className="border-b border-border p-3"><Editor label={<><Plus className="h-3.5 w-3.5" />{c.addVehicleBrand}</>}>{brandForm()}</Editor></div>
        <ul className="max-h-[70vh] overflow-y-auto p-1">
          {brands.map((b) => (
            <li key={b.id}>
              <Link href={`/admin/catalog?tab=vehicles&brand=${b.id}`} className={cn("flex items-center justify-between rounded px-3 py-2 text-sm", b.id === brand?.id ? "bg-brand text-white" : "hover:bg-subtle")}>
                <span className="font-medium">{b.name}{b.isPopular && " ★"}</span><span className="tabular text-xs opacity-70">{b._count.models}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      {brand ? (
        <div className="space-y-4">
          <Card>
            <CardHeader
              title={brand.name}
              action={<div className="flex gap-1">
                <Editor label={<><Pencil className="h-3.5 w-3.5" />{d.common.edit}</>}>{brandForm(brand)}</Editor>
                <ConfirmAction size="sm" variant="ghost" className="text-danger" action={deleteVehicleEntity.bind(null, "brand", brand.id)}>{d.common.delete}</ConfirmAction>
              </div>}
            />
            <div className="border-b border-border p-3"><Editor label={<><Plus className="h-3.5 w-3.5" />{c.addModel}</>}>{modelForm()}</Editor></div>
            <Table>
              <THead><tr><Th>{c.models}</Th><Th>{c.series}</Th><Th>{c.yearFrom}–{c.yearTo}</Th><Th>{c.engines}</Th><Th className="text-end">{d.admin.common.actions}</Th></tr></THead>
              <tbody>
                {models.map((m) => (
                  <Tr key={m.id} className={m.id === model?.id ? "bg-brand/5" : ""}>
                    <Td><Link href={`/admin/catalog?tab=vehicles&brand=${brand.id}&model=${m.id}`} className="font-semibold text-brand hover:underline">{m.name}</Link></Td>
                    <Td>{m.series ?? "—"}</Td>
                    <Td className="tabular">{m.yearFrom}–{m.yearTo ?? "…"}</Td>
                    <Td className="tabular">{m._count.engines}</Td>
                    <Td className="text-end">
                      <div className="flex justify-end gap-1">
                        <Editor label={<Pencil className="h-3.5 w-3.5" />}>{modelForm(m)}</Editor>
                        <ConfirmAction size="sm" variant="ghost" className="text-danger" action={deleteVehicleEntity.bind(null, "model", m.id)}>{d.common.delete}</ConfirmAction>
                      </div>
                    </Td>
                  </Tr>
                ))}
                {models.length === 0 && <Tr><Td colSpan={5} className="py-6 text-center text-muted">{d.admin.common.empty}</Td></Tr>}
              </tbody>
            </Table>
          </Card>
          {model && (
            <Card>
              <CardHeader title={`${brand.name} ${model.name} — ${c.engines}`} />
              <div className="border-b border-border p-3"><Editor label={<><Plus className="h-3.5 w-3.5" />{c.addEngine}</>}>{engineForm()}</Editor></div>
              <Table>
                <THead><tr><Th>{c.engineName}</Th><Th>{c.engineCode}</Th><Th>{c.fuel}</Th><Th>{c.power}</Th><Th>{c.yearFrom}–{c.yearTo}</Th><Th>{d.product.compatibility}</Th><Th className="text-end">{d.admin.common.actions}</Th></tr></THead>
                <tbody>
                  {engines.map((e) => (
                    <Tr key={e.id}>
                      <Td className="font-semibold">{e.name}</Td>
                      <Td className="font-mono text-xs">{e.engineCode ?? "—"}</Td>
                      <Td>{d.vehicleSelector.fuel[e.fuel]}</Td>
                      <Td className="tabular">{e.powerHp ?? "—"}</Td>
                      <Td className="tabular">{e.yearFrom}–{e.yearTo ?? "…"}</Td>
                      <Td className="tabular">{e._count.compatibilities}</Td>
                      <Td className="text-end">
                        <div className="flex justify-end gap-1">
                          <Editor label={<Pencil className="h-3.5 w-3.5" />}>{engineForm(e)}</Editor>
                          {e._count.compatibilities === 0 && <ConfirmAction size="sm" variant="ghost" className="text-danger" action={deleteVehicleEntity.bind(null, "engine", e.id)}>{d.common.delete}</ConfirmAction>}
                        </div>
                      </Td>
                    </Tr>
                  ))}
                  {engines.length === 0 && <Tr><Td colSpan={7} className="py-6 text-center text-muted">{d.admin.common.empty}</Td></Tr>}
                </tbody>
              </Table>
            </Card>
          )}
        </div>
      ) : (
        <Card className="p-10 text-center text-muted">{c.vehicles}: {brands.length}</Card>
      )}
    </div>
  );
}
