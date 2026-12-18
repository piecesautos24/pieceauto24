export const LOCALES = ["fr", "ar", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "fr";
export const LOCALE_COOKIE = "pa24_locale";
export const THEME_COOKIE = "pa24_theme";
export const LOCALE_LABELS: Record<Locale, string> = { fr: "Français", ar: "العربية", en: "English" };

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (LOCALES as readonly string[]).includes(v);
}

export function dirOf(locale: Locale): "rtl" | "ltr" {
  return locale === "ar" ? "rtl" : "ltr";
}

/** "{count} résultat(s)" + { count: 3 } → "3 résultat(s)" */
export function fmt(template: string, vars: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}

type LocalizedRecord = { [k: string]: unknown };
/** Pick nameAr / nameEn with French fallback: localized(category, "name", "ar") */
export function localized(rec: LocalizedRecord, field: string, locale: Locale): string {
  const suffix = locale === "fr" ? "Fr" : locale === "ar" ? "Ar" : "En";
  const v = rec[`${field}${suffix}`];
  if (typeof v === "string" && v.trim()) return v;
  return String(rec[`${field}Fr`] ?? "");
}
