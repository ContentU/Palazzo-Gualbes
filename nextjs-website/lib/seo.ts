import { headers } from "next/headers";
import { DEFAULT_LANG, localizePath, type Lang } from "@/lib/i18n";

export const PUBLIC_SITE_URL = "https://www.palazzogualbes.it";
export const absoluteUrl = (path: string) =>
  new URL(path.startsWith("/") ? path : `/${path}`, PUBLIC_SITE_URL).toString();

/**
 * Production is only indexable when the deployment is explicitly approved
 * AND the incoming request uses the canonical hostname. Netlify staging
 * aliases remain noindex even when the production domain points at this site.
 */
export async function isPublicProduction(): Promise<boolean> {
  if (process.env.SEO_INDEXABLE !== "true") return false;
  const host = (await headers()).get("host")?.split(":")[0].toLowerCase();
  return host === "www.palazzogualbes.it";
}

/** canonical della pagina nella sua lingua: ("/camere", "en") → https://www.palazzogualbes.it/en/camere */
export async function canonicalFor(path: string, lang: Lang = DEFAULT_LANG) {
  return (await isPublicProduction()) ? absoluteUrl(localizePath(path, lang)) : undefined;
}
