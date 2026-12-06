"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { localizePath, stripLang } from "@/lib/i18n";
import { useLang } from "./LangProvider";

// Selettore di lingua. In italiano compare solo se esiste almeno la home inglese; porta alla stessa pagina in inglese
// quando c'è, altrimenti alla home /en. In inglese porta sempre alla stessa pagina italiana.
export default function LangSwitch({ englishPaths }: { englishPaths: string[] }) {
  const lang = useLang();
  const pathname = usePathname() ?? "/";
  const here = stripLang(pathname.replace(/\/$/, "") || "/");
  const cls = "hidden lg:inline font-semibold text-small text-olive hover:underline underline-offset-4";

  if (lang === "en") {
    return <Link href={here} hrefLang="it" lang="it" className={cls}>Italiano</Link>;
  }
  if (!englishPaths.includes("/")) return null;
  const target = englishPaths.includes(here) ? here : "/";
  return <Link href={localizePath(target, "en")} hrefLang="en" lang="en" className={cls}>English</Link>;
}
