import type { Locale } from "@/lib/validation";
import en, { type Dictionary } from "./en";
import ta from "./ta";

export type { Dictionary, ErrorKey } from "./en";
export const DEFAULT_LOCALE: Locale = "ta";
export const LOCALE_COOKIE = "lang";

const dictionaries: Record<Locale, Dictionary> = { en, ta };
export const getDictionary = (locale: Locale) => dictionaries[locale];
