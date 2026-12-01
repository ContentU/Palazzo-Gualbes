/**
 * SEO release switch.
 * Never set SEO_INDEXABLE=true on the development Netlify site.
 * On the separate public production deployment set SEO_INDEXABLE=true
 * only when DNS/redirects and the domain are ready.
 */
export const PUBLIC_SITE_URL = "https://www.palazzogualbes.it";
export const SEO_INDEXABLE = process.env.SEO_INDEXABLE === "true";

export const absoluteUrl = (path: string) =>
  new URL(path.startsWith("/") ? path : `/${path}`, PUBLIC_SITE_URL).toString();

export const canonicalFor = (path: string) =>
  SEO_INDEXABLE ? path : undefined;
