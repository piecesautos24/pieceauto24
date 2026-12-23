import "server-only";
import { db } from "./db";
import { DEFAULT_WEIGHTS, type SelectionWeights } from "./sourcing/ranking";

export type AppSettings = {
  selectionWeights: SelectionWeights;
  staleAfterHours: number;
  limitedStockThreshold: number;
  store: { phone: string; email: string; address: string };
};

export const DEFAULT_SETTINGS: AppSettings = {
  selectionWeights: DEFAULT_WEIGHTS,
  staleAfterHours: 24,
  limitedStockThreshold: 0, // 0 = "En stock" dès 1 pièce chez le fournisseur, jamais « Stock limité »
  store: { phone: "+216 70 000 024", email: "contact@pieceauto24.tn", address: "Tunis, Tunisie" },
};

export async function getSettings(): Promise<AppSettings> {
  const rows = await db.setting.findMany();
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value])) as Partial<AppSettings>;
  return {
    selectionWeights: { ...DEFAULT_SETTINGS.selectionWeights, ...(map.selectionWeights ?? {}) },
    staleAfterHours: Number(map.staleAfterHours ?? DEFAULT_SETTINGS.staleAfterHours),
    limitedStockThreshold: Number(map.limitedStockThreshold ?? DEFAULT_SETTINGS.limitedStockThreshold),
    store: { ...DEFAULT_SETTINGS.store, ...(map.store ?? {}) },
  };
}

export async function saveSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
  await db.setting.upsert({ where: { key }, create: { key, value: value as object }, update: { value: value as object } });
}
