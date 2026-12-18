"use client";
import { useEffect, useState, useTransition } from "react";
import { Car, Loader2 } from "lucide-react";
import { selectVehicle } from "@/app/actions/preferences";
import { useI18n } from "@/lib/i18n/client";
import { Select } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Brand = { id: string; name: string; isPopular: boolean };
type Model = { id: string; name: string; series: string | null; yearFrom: number; yearTo: number | null };
type Engine = { id: string; name: string; fuel: string; powerHp: number | null; engineCode: string | null };

async function get<T>(qs: string): Promise<T> {
  const r = await fetch(`/api/vehicles?${qs}`);
  if (!r.ok) throw new Error("vehicle api");
  return r.json();
}

export function VehicleSelector({ layout = "grid", next, className }: { layout?: "grid" | "stack"; next?: string; className?: string }) {
  const { d } = useI18n();
  const [brands, setBrands] = useState<Brand[]>([]);
  const [models, setModels] = useState<Model[]>([]);
  const [years, setYears] = useState<number[]>([]);
  const [engines, setEngines] = useState<Engine[]>([]);
  const [brandId, setBrandId] = useState("");
  const [modelId, setModelId] = useState("");
  const [year, setYear] = useState("");
  const [engineId, setEngineId] = useState("");
  const [loading, setLoading] = useState<string | null>("brands");
  const [error, setError] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => {
    get<Brand[]>("level=brands").then(setBrands).catch(() => setError(true)).finally(() => setLoading(null));
  }, []);

  function onBrand(id: string) {
    setBrandId(id); setModelId(""); setYear(""); setEngineId(""); setModels([]); setYears([]); setEngines([]);
    if (!id) return;
    setLoading("models");
    get<Model[]>(`level=models&brandId=${id}`).then(setModels).catch(() => setError(true)).finally(() => setLoading(null));
  }
  function onModel(id: string) {
    setModelId(id); setYear(""); setEngineId(""); setYears([]); setEngines([]);
    if (!id) return;
    setLoading("years");
    get<number[]>(`level=years&modelId=${id}`).then(setYears).catch(() => setError(true)).finally(() => setLoading(null));
  }
  function onYear(y: string) {
    setYear(y); setEngineId(""); setEngines([]);
    if (!y) return;
    setLoading("engines");
    get<Engine[]>(`level=engines&modelId=${modelId}&year=${y}`)
      .then((list) => {
        setEngines(list);
        if (list.length === 1) setEngineId(list[0].id);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(null));
  }

  const series = [...new Set(models.map((m) => m.series ?? ""))];
  const fuel = d.vehicleSelector.fuel as Record<string, string>;

  const step = (n: number, label: string, active: boolean, children: React.ReactNode, busy: boolean) => (
    <div className={cn("min-w-0", !active && "opacity-60")}>
      <span className="mb-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted">
        <span className={cn("flex h-5 w-5 items-center justify-center rounded-full text-[11px] text-white", active ? "bg-brand" : "bg-muted")}>{n}</span>
        {label}
        {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      </span>
      {children}
    </div>
  );

  return (
    <form
      className={cn("grid gap-3", layout === "grid" ? "sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto] lg:items-end" : "", className)}
      onSubmit={(e) => {
        e.preventDefault();
        if (engineId) start(() => selectVehicle(engineId, next));
      }}
    >
      {step(1, d.vehicleSelector.step1, true,
        <Select value={brandId} onChange={(e) => onBrand(e.target.value)} aria-label={d.vehicleSelector.chooseBrand} disabled={!brands.length}>
          <option value="">{d.vehicleSelector.chooseBrand}</option>
          {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </Select>, loading === "brands")}
      {step(2, d.vehicleSelector.step2, !!brandId,
        <Select value={modelId} onChange={(e) => onModel(e.target.value)} disabled={!brandId || !models.length} aria-label={d.vehicleSelector.chooseModel}>
          <option value="">{brandId && !models.length && loading !== "models" ? d.vehicleSelector.noModels : d.vehicleSelector.chooseModel}</option>
          {series.map((s) =>
            s ? (
              <optgroup key={s} label={s}>
                {models.filter((m) => m.series === s).map((m) => <option key={m.id} value={m.id}>{m.name} ({m.yearFrom}–{m.yearTo ?? ""})</option>)}
              </optgroup>
            ) : (
              models.filter((m) => !m.series).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)
            ),
          )}
        </Select>, loading === "models")}
      {step(3, d.vehicleSelector.step3, !!modelId,
        <Select value={year} onChange={(e) => onYear(e.target.value)} disabled={!modelId || !years.length} aria-label={d.vehicleSelector.chooseYear}>
          <option value="">{d.vehicleSelector.chooseYear}</option>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </Select>, loading === "years")}
      {step(4, d.vehicleSelector.step4, !!year,
        <Select value={engineId} onChange={(e) => setEngineId(e.target.value)} disabled={!year || !engines.length} aria-label={d.vehicleSelector.chooseEngine}>
          <option value="">{d.vehicleSelector.chooseEngine}</option>
          {engines.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name} {e.powerHp ? `${e.powerHp} ${d.vehicleSelector.hp}` : ""} · {fuel[e.fuel] ?? e.fuel}{e.engineCode ? ` (${e.engineCode})` : ""}
            </option>
          ))}
        </Select>, loading === "engines")}
      <Button type="submit" size="md" disabled={!engineId || pending} className="h-10 w-full lg:w-auto">
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Car className="h-4 w-4" />}
        {d.vehicleSelector.showParts}
      </Button>
      {error && <p className="text-sm text-danger sm:col-span-2 lg:col-span-5">{d.common.errorGeneric}</p>}
    </form>
  );
}
