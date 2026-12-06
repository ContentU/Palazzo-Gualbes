import type { Article, SiteSettings, Suite } from "@/content/types";
import { absoluteUrl } from "@/lib/seo";
import { DEFAULT_LANG, IN_LANGUAGE, localizePath, ui, type Lang } from "@/lib/i18n";

const HOTEL_ID = absoluteUrl("/#hotel");

/** JSON-LD script output uses controlled CMS fields and JSON.stringify.
 * Escape < so even a malformed CMS value cannot break out of the tag.
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  const serialized = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serialized }} />;
}

// Un solo "Hotel" (stesso @id) con url, descrizione e lingua della pagina che lo mostra
export function hotelSchema(site: SiteSettings, lang: Lang = DEFAULT_LANG): Record<string, unknown> {
  const social = site.social
    .map((item) => item.href)
    .filter((href) => /^https:\/\//.test(href) && !/^https:\/\/(www\.)?(instagram|facebook)\.com\/?$/.test(href));
  return {
    "@context": "https://schema.org",
    "@type": "Hotel",
    "@id": HOTEL_ID,
    name: "Palazzo Gualbes",
    url: absoluteUrl(localizePath("/", lang)),
    description: ui[lang].hotelDescription,
    inLanguage: IN_LANGUAGE[lang],
    address: {
      "@type": "PostalAddress",
      streetAddress: site.street,
      addressLocality: "Palermo",
      addressRegion: "Sicilia",
      addressCountry: "IT",
    },
    telephone: site.phone.label,
    email: site.email,
    logo: absoluteUrl("/logo.svg"),
    ...(social.length ? { sameAs: social } : {}),
  };
}

export function roomSchema(suite: Suite, lang: Lang = DEFAULT_LANG): Record<string, unknown> {
  const pageUrl = absoluteUrl(localizePath(`/camere/${encodeURIComponent(suite.slug)}`, lang));
  return {
    "@context": "https://schema.org",
    "@type": "HotelRoom",
    "@id": `${pageUrl}#room`,
    name: suite.title,
    description: suite.text,
    url: pageUrl,
    inLanguage: IN_LANGUAGE[lang],
    ...(suite.cover?.src ? { image: [suite.cover.src] } : {}),
    containedInPlace: { "@id": HOTEL_ID },
  };
}

export function articleSchema(article: Article, lang: Lang = DEFAULT_LANG): Record<string, unknown> {
  const pageUrl = absoluteUrl(localizePath(`/journal/${encodeURIComponent(article.slug)}`, lang));
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${pageUrl}#article`,
    headline: article.title,
    description: article.lead || article.excerpt,
    url: pageUrl,
    inLanguage: IN_LANGUAGE[lang],
    ...(article.publishedAt ? { datePublished: article.publishedAt } : {}),
    ...(article.cover?.src ? { image: [article.cover.src] } : {}),
    publisher: { "@id": HOTEL_ID },
    mainEntityOfPage: { "@type": "WebPage", "@id": pageUrl },
  };
}
