import { db } from "@/lib/db";
import { getI18n } from "@/lib/i18n/server";

/** Shown while the store runs on demo data (setting "demoMode"). Turn it off in Admin → Settings. */
export async function DemoBanner() {
  const s = await db.setting.findUnique({ where: { key: "demoMode" } });
  if (s?.value !== true) return null;
  const { d } = await getI18n();
  return <div className="bg-brand px-4 py-1 text-center text-xs font-semibold text-white">{d.common.demoData} — PieceAuto24</div>;
}
