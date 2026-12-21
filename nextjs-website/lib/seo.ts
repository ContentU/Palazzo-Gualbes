import { headers } from "next/headers";
import { DEFAULT_LANG, localizePath, type Lang } from "@/lib/i18n";
import { isIndexable, PUBLIC_SITE_URL } from "@/lib/seo-gate";

export { PUBLIC_SITE_URL };
export const absoluteUrl = (path: string) =>
  new URL(path.startsWith("/") ? path : `/${path}`, PUBLIC_SITE_URL).toString();

/**
 * Production is only indexable when the deployment is explicitly approved
 * AND the incoming request uses the canonical hostname. Netlify staging
 * aliases remain noindex even when the production domain points at this site.
 */
export async function isPublicProduction(): Promise<boolean> {
  if (process.env.SEO_INDEXABLE !== "true") return false;
  return isIndexable(process.env.SEO_INDEXABLE, (await headers()).get("host"));
}

/** canonical della pagina nella sua lingua: ("/camere", "en") → https://www.palazzogualbes.it/en/camere */
export async function canonicalFor(path: string, lang: Lang = DEFAULT_LANG) {
  return (await isPublicProduction()) ? absoluteUrl(localizePath(path, lang)) : undefined;
}
