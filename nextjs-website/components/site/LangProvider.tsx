"use client";

import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_LANG, ui, type Lang } from "@/lib/i18n";

const LangContext = createContext<Lang>(DEFAULT_LANG);

// La lingua della pagina per i componenti client (menu, form, booking...): arriva dal segmento [lang]
export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);
/** testi fissi dell'interfaccia nella lingua della pagina */
export const useUi = () => ui[useLang()];
