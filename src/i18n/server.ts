import "server-only";
import { cookies } from "next/headers";
import { LOCALES, type Locale } from "@/lib/validation";
import { DEFAULT_LOCALE, LOCALE_COOKIE, getDictionary } from ".";

export async function getLocale(): Promise<Locale> {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return LOCALES.find((locale) => locale === value) ?? DEFAULT_LOCALE;
}

export const getT = async () => getDictionary(await getLocale());
