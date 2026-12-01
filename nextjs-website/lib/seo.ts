import { headers } from "next/headers";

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

export async function canonicalFor(path: string) {
  return (await isPublicProduction()) ? absoluteUrl(path) : undefined;
}
