// Lingua della richiesta nei componenti server (pagine e layout sotto app/[lang])
import { notFound } from "next/navigation";
import { isLang, type Lang } from "@/lib/i18n";
import { isEnglishReady } from "@/lib/content";

/** legge e valida [lang]; una lingua sconosciuta è un 404 */
export async function langOf(params: Promise<{ lang: string }>): Promise<Lang> {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return lang;
}

/** una pagina /en esiste solo se i suoi testi inglesi sono pubblicati in Sanity; altrimenti 404 (path = percorso italiano, es. "/camere") */
export async function requireEnglish(lang: Lang, path: string) {
  if (lang === "en" && !(await isEnglishReady(path))) notFound();
}
