import type { MetadataRoute } from "next";
import { getArticles, getEnglishPaths, getSuites } from "@/lib/content";
import { absoluteUrl, isPublicProduction } from "@/lib/seo";
import { localizePath } from "@/lib/i18n";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // A deliberately empty sitemap in staging. Production sitemap goes live
  // only with the explicit SEO_INDEXABLE=true release switch.
  if (!(await isPublicProduction())) return [];

  const fixed = [
    "/", "/il-palazzo", "/la-storia", "/camere", "/servizi", "/privacy-policy", "/cookie-policy",
    "/experience", "/journal", "/contatti",
  ];
  // Pagine con versione inglese (testi EN pubblicati in Sanity): ogni coppia IT/EN è elencata con gli hreflang reciproci;
  // le pagine solo italiane restano come prima.
  const english = new Set(await getEnglishPaths());
  const pair = (path: string): MetadataRoute.Sitemap =>
    english.has(path)
      ? (["it", "en"] as const).map((lang) => ({
          url: absoluteUrl(localizePath(path, lang)),
          alternates: { languages: { it: absoluteUrl(path), en: absoluteUrl(localizePath(path, "en")) } },
        }))
      : [{ url: absoluteUrl(path) }];
  const entries: MetadataRoute.Sitemap = fixed.flatMap((path) =>
    pair(path).map((e) => ({ ...e, changeFrequency: path === "/" ? ("weekly" as const) : ("monthly" as const) })),
  );

  const suites = await getSuites();
  for (const suite of suites) {
    // Sanity must have approved essential details for an accommodation
    // before its detail page becomes discoverable through the sitemap.
    if (!suite.slug || !suite.title || !suite.intro?.text || !suite.seo?.description) continue;
    entries.push(...pair(`/camere/${encodeURIComponent(suite.slug)}`));
  }

  // The seed project contains sample Journal content. Enable only once
  // every public article is editorially approved in Sanity.
  if (process.env.SEO_INCLUDE_JOURNAL_ARTICLES === "true") {
    const articles = await getArticles();
    for (const article of articles) {
      if (!article.slug || !article.title || !article.body?.length) continue;
      entries.push(...pair(`/journal/${encodeURIComponent(article.slug)}`));
    }
  }

  return entries;
}
