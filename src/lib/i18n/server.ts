import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import fr from "./fr";
import en from "./en";
import ar from "./ar";
import { DEFAULT_LOCALE, LOCALE_COOKIE, THEME_COOKIE, dirOf, isLocale, type Locale } from "./config";
import type { Dictionary } from "./types";

const dictionaries: Record<Locale, Dictionary> = { fr, en, ar };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}

export const getLocale = cache(async (): Promise<Locale> => {
  const v = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(v) ? v : DEFAULT_LOCALE;
});

export const getI18n = cache(async () => {
  const locale = await getLocale();
  return { locale, d: dictionaries[locale], dir: dirOf(locale) };
});

export async function getTheme(): Promise<"light" | "dark"> {
  return (await cookies()).get(THEME_COOKIE)?.value === "dark" ? "dark" : "light";
}
