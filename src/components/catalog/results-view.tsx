import Link from "next/link";
import { Suspense } from "react";
import { SearchX, SlidersHorizontal, Car } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/types";
import { fmt } from "@/lib/i18n/config";
import type { SearchParams, SearchResult, SelectedVehicle } from "@/lib/catalog/queries";
import { withParams, type RawParams } from "@/lib/catalog/params";
import { ProductGrid } from "@/components/product/product-card";
import { EmptyState } from "@/components/ui/misc";
import { buttonClass } from "@/components/ui/button";
import { SortSelect } from "./sort-select";

const AVAILS = ["IN_STOCK", "LIMITED", "ON_ORDER"] as const;
const CONDS = ["NEW", "USED", "REFURBISHED"] as const;

/** Shared results layout for /search, /c/[slug]: filters sidebar + sort + grid + pagination. */
export function ResultsView({ d, result, params, raw, basePath, vehicle, hidden = {} }: {
  d: Dictionary;
  result: SearchResult;
  params: SearchParams;
  raw: RawParams;
  basePath: string;
  vehicle: SelectedVehicle | null;
  hidden?: Record<string, string>;
}) {
  const filters = (
    <form method="get" action={basePath} className="space-y-6">
      {Object.entries({ ...hidden, ...(params.q ? { q: params.q } : {}), ...(params.sort ? { sort: params.sort } : {}), ...(params.allVehicles ? { all: "1" } : {}) }).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <fieldset>
        <legend className="mb-2 text-sm font-bold">{d.catalog.priceRange} (DT)</legend>
        <div className="flex items-center gap-2">
          <input name="min" type="number" min={0} step="1" defaultValue={params.min ?? ""} placeholder={`${d.catalog.min} ${result.facets.priceMin}`} className="h-9 w-full rounded-md border border-border bg-card px-2 text-sm" aria-label={d.catalog.min} />
          <span className="text-muted">–</span>
          <input name="max" type="number" min={0} step="1" defaultValue={params.max ?? ""} placeholder={`${d.catalog.max} ${result.facets.priceMax}`} className="h-9 w-full rounded-md border border-border bg-card px-2 text-sm" aria-label={d.catalog.max} />
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-bold">{d.catalog.availability}</legend>
        <div className="space-y-1.5">
          {AVAILS.map((a) => (
            <label key={a} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="avail" value={a} defaultChecked={params.availability?.includes(a)} className="h-4 w-4 accent-[var(--brand)]" />
              {d.availability[a]}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-bold">{d.catalog.condition}</legend>
        <div className="space-y-1.5">
          {CONDS.map((c) => (
            <label key={c} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="cond" value={c} defaultChecked={params.conditions?.includes(c)} className="h-4 w-4 accent-[var(--brand)]" />
              {d.catalog[`condition_${c}`]}
            </label>
          ))}
        </div>
      </fieldset>
      {result.facets.brands.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-sm font-bold">{d.catalog.brands}</legend>
          <div className="max-h-64 space-y-1.5 overflow-y-auto pe-1">
            {result.facets.brands.map((b) => (
              <label key={b.name} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="brand" value={b.name} defaultChecked={params.brands?.includes(b.name)} className="h-4 w-4 accent-[var(--brand)]" />
                <span className="flex-1">{b.name}</span>
                <span className="text-xs text-muted tabular">{b.count}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="flex gap-2">
        <button type="submit" className={buttonClass("primary", "sm", "flex-1")}>{d.catalog.applyFilters}</button>
        <Link href={withParams(basePath, {}, { ...hidden, q: params.q })} className={buttonClass("outline", "sm")}>{d.catalog.resetFilters}</Link>
      </div>
    </form>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
      <aside>
        <details className="rounded-lg border border-border bg-card p-4 lg:hidden">
          <summary className="flex cursor-pointer items-center gap-2 text-sm font-bold"><SlidersHorizontal className="h-4 w-4" />{d.catalog.showFilters}</summary>
          <div className="mt-4">{filters}</div>
        </details>
        <div className="sticky top-36 hidden rounded-lg border border-border bg-card p-4 lg:block">
          <p className="mb-4 flex items-center gap-2 font-bold"><SlidersHorizontal className="h-4 w-4" />{d.catalog.filters}</p>
          {filters}
        </div>
      </aside>
      <div className="min-w-0">
        {vehicle && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-brand/30 bg-brand-soft px-4 py-2.5 text-sm">
            <span className="flex items-center gap-2">
              <Car className="h-4 w-4 text-brand" />
              {params.allVehicles ? vehicle.label : fmt(d.catalog.onlyCompatible, { vehicle: vehicle.label })}
            </span>
            <Link href={withParams(basePath, raw, { all: params.allVehicles ? undefined : "1", page: undefined })} className="font-semibold text-brand hover:underline">
              {params.allVehicles ? fmt(d.catalog.onlyCompatible, { vehicle: vehicle.model }) : d.common.viewAll}
            </Link>
          </div>
        )}
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="text-sm text-muted">{fmt(d.catalog.results, { count: result.total })}</p>
          <Suspense><SortSelect value={params.sort ?? "relevance"} /></Suspense>
        </div>
        {result.items.length ? (
          <ProductGrid items={result.items} className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3" />
        ) : (
          <EmptyState icon={<SearchX className="h-10 w-10" />} title={d.catalog.noResults} text={d.catalog.noResultsHint} />
        )}
        {result.pages > 1 && (
          <nav className="mt-8 flex items-center justify-center gap-2" aria-label={d.common.page}>
            {result.page > 1 && <Link className={buttonClass("outline", "sm")} href={withParams(basePath, raw, { page: String(result.page - 1) })}>{d.common.previous}</Link>}
            <span className="px-3 text-sm tabular">{result.page} / {result.pages}</span>
            {result.page < result.pages && <Link className={buttonClass("outline", "sm")} href={withParams(basePath, raw, { page: String(result.page + 1) })}>{d.common.next}</Link>}
          </nav>
        )}
      </div>
    </div>
  );
}
