"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Locale } from "@/lib/validation";
import { DEFAULT_LOCALE, getDictionary } from ".";

const LocaleContext = createContext<Locale>(DEFAULT_LOCALE);

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

export const useLocale = () => useContext(LocaleContext);
export const useT = () => getDictionary(useLocale());
