"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { localizePath, stripLang, type Lang } from "@/lib/i18n";
import { useLang, useUi } from "./LangProvider";

// Indirizzo della pagina corrente in ciascuna lingua. In italiano l'inglese esiste solo se c'è almeno la home /en:
// porta alla stessa pagina in inglese quando c'è, altrimenti alla home /en. In inglese l'italiano è sempre la stessa pagina.
function useLangHrefs(englishPaths: string[]): Record<Lang, string | null> {
  const lang = useLang();
  const pathname = usePathname() ?? "/";
  const here = stripLang(pathname.replace(/\/$/, "") || "/");
  if (lang === "en") return { it: here, en: localizePath(here, "en") };
  if (!englishPaths.includes("/")) return { it: here, en: null };
  return { it: here, en: localizePath(englishPaths.includes(here) ? here : "/", "en") };
}

// Selettore di lingua. "header": il link verso l'altra lingua, solo da desktop (≥ 901 px).
// "menu": IT / EN nel menu da mobile e tablet (< 901 px), con la lingua attiva evidenziata; onNavigate chiude il menu.
export default function LangSwitch({ englishPaths, variant = "header", onNavigate }: { englishPaths: string[]; variant?: "header" | "menu"; onNavigate?: () => void }) {
  const lang = useLang();
  const t = useUi();
  const hrefs = useLangHrefs(englishPaths);

  if (variant === "menu") {
    if (!hrefs.en) return null;
    const items = [
      { code: "it" as const, short: "IT", label: t.langItalian },
      { code: "en" as const, short: "EN", label: t.langEnglish },
    ];
    return (
      <ul aria-label={t.language} className="lg:hidden flex items-center gap-1 font-semibold text-small">
        {items.map((l, i) => (
          <li key={l.code} className="flex items-center gap-1">
            {i > 0 && <span aria-hidden="true" className="text-olive/40">/</span>}
            {l.code === lang ? (
              <span aria-current="true" className="grid place-items-center min-w-11 h-11 text-red underline underline-offset-4" title={l.label}>{l.short}</span>
            ) : (
              <Link href={hrefs[l.code]!} hrefLang={l.code} lang={l.code} aria-label={l.label} onClick={onNavigate} className="grid place-items-center min-w-11 h-11 text-olive hover:underline underline-offset-4">
                {l.short}
              </Link>
            )}
          </li>
        ))}
      </ul>
    );
  }

  const cls = "hidden lg:inline font-semibold text-small text-olive hover:underline underline-offset-4";
  if (lang === "en") return <Link href={hrefs.it!} hrefLang="it" lang="it" className={cls}>Italiano</Link>;
  if (!hrefs.en) return null;
  return <Link href={hrefs.en} hrefLang="en" lang="en" className={cls}>English</Link>;
}
