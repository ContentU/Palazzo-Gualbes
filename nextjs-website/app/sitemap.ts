import type { MetadataRoute } from "next";
import { getArticles, getSuites } from "@/lib/content";
import { absoluteUrl, SEO_INDEXABLE } from "@/lib/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // A deliberately empty sitemap in staging. Production sitemap goes live
  // only with the explicit SEO_INDEXABLE=true release switch.
  if (!SEO_INDEXABLE) return [];

  const fixed = [
    "/", "/il-palazzo", "/la-storia", "/camere", "/servizi",
    "/experience", "/journal", "/contatti",
  ];
  const entries: MetadataRoute.Sitemap = fixed.map((path) => ({
    url: absoluteUrl(path),
    changeFrequency: path === "/" ? "weekly" : "monthly",
  }));

  const suites = await getSuites();
  for (const suite of suites) {
    // Sanity must have approved essential details for an accommodation
    // before its detail page becomes discoverable through the sitemap.
    if (!suite.slug || !suite.title || !suite.intro?.text || !suite.seo?.description) continue;
    entries.push({ url: absoluteUrl(`/camere/${encodeURIComponent(suite.slug)}`) });
  }

  // The seed project contains sample Journal content. Enable only once
  // every public article is editorially approved in Sanity.
  if (process.env.SEO_INCLUDE_JOURNAL_ARTICLES === "true") {
    const articles = await getArticles();
    for (const article of articles) {
      if (!article.slug || !article.title || !article.body?.length) continue;
      entries.push({
        url: absoluteUrl(`/journal/${encodeURIComponent(article.slug)}`),
        ...(article.publishedAt ? { lastModified: new Date(article.publishedAt) } : {}),
      });
    }
  }

  return entries;
}
