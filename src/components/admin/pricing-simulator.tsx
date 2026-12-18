"use client";
import { useState } from "react";
import { computeSellingPrice, type RuleInput } from "@/lib/pricing/engine";
import { useI18n } from "@/lib/i18n/client";
import { formatPrice } from "@/lib/money";
import { Field, Input, Select } from "@/components/ui/form";

export function PricingSimulator({ rules }: { rules: RuleInput[] }) {
  const { d, locale } = useI18n();
  const t = d.admin.pricing;
  const [cost, setCost] = useState(100);
  const [ruleId, setRuleId] = useState(rules.find((r) => r.scope === "GLOBAL")?.id ?? rules[0]?.id ?? "");
  const rule = rules.find((r) => r.id === ruleId);
  const r = rule ? computeSellingPrice(cost, rule) : null;
  return (
    <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <Field label={`${t.purchase} (DT)`}><Input type="number" min={0} step="0.001" value={cost} onChange={(e) => setCost(Number(e.target.value) || 0)} /></Field>
      <Field label={t.rules}><Select value={ruleId} onChange={(e) => setRuleId(e.target.value)}>{rules.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
      {r && (
        <div className="rounded-md bg-brand-soft px-4 py-2 text-sm">
          <p>{t.result}: <b className="text-lg tabular text-brand">{formatPrice(r.price, locale)}</b></p>
          <p className="text-xs text-muted">{d.admin.sourcing.profit}: {formatPrice(r.profit, locale)} · {r.marginPercent.toFixed(1)} %</p>
        </div>
      )}
    </div>
  );
}
