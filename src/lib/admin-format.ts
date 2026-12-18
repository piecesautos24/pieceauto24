// Formatting helpers for admin pages (server or client).
export function dateTime(d: Date | null | undefined, locale: string) {
  if (!d) return "—";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-TN-u-nu-latn" : locale, { dateStyle: "short", timeStyle: "short" }).format(d);
}

export function relative(d: Date | null | undefined, locale: string, now = new Date()) {
  if (!d) return "—";
  const rtf = new Intl.RelativeTimeFormat(locale === "ar" ? "ar-u-nu-latn" : locale, { numeric: "auto" });
  const s = Math.round((d.getTime() - now.getTime()) / 1000);
  const abs = Math.abs(s);
  if (abs < 60) return rtf.format(s, "second");
  if (abs < 3600) return rtf.format(Math.round(s / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(s / 3600), "hour");
  return rtf.format(Math.round(s / 86400), "day");
}
