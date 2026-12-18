import { Prisma } from "@prisma/client";

/** Convert Prisma Decimal / number / null into a plain number (3-decimal precision for TND). */
export function num(v: Prisma.Decimal | number | string | null | undefined): number {
  if (v === null || v === undefined) return 0;
  return Math.round(Number(v) * 1000) / 1000;
}

export function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

const localeMap: Record<string, string> = { fr: "fr-TN", ar: "ar-TN", en: "en-GB" };

export function formatPrice(value: number | null | undefined, locale = "fr"): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  const formatted = new Intl.NumberFormat(localeMap[locale] ?? "fr-TN", {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
    numberingSystem: "latn",
  }).format(value);
  return locale === "ar" ? `${formatted} د.ت` : `${formatted} DT`;
}

export function formatPercent(value: number, locale = "fr"): string {
  return new Intl.NumberFormat(localeMap[locale] ?? "fr-TN", {
    maximumFractionDigits: 1,
    numberingSystem: "latn",
  }).format(value) + " %";
}
