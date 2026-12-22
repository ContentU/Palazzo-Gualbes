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
      // CAP preso dal campo "città" approvato in Sanity ("90134 Palermo"), mai inventato
      ...(postalCode(site.city) ? { postalCode: postalCode(site.city) } : {}),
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

const postalCode = (city: string) => /\b\d{5}\b/.exec(city ?? "")?.[0];

// @id della suite uguale in italiano e in inglese (URL italiano canonico): è la stessa camera, cambia solo la pagina
export const roomId = (slug: string) => `${absoluteUrl(`/camere/${encodeURIComponent(slug)}`)}#room`;

export function roomSchema(suite: Suite, lang: Lang = DEFAULT_LANG): Record<string, unknown> {
  const pageUrl = absoluteUrl(localizePath(`/camere/${encodeURIComponent(suite.slug)}`, lang));
  return {
    "@context": "https://schema.org",
    "@type": "HotelRoom",
    "@id": roomId(suite.slug),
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

/** briciole di pane per suite e articoli: Home → sezione (etichetta del menu in Sanity) → pagina */
export function breadcrumbSchema(site: SiteSettings, section: "/camere" | "/journal", current: { name: string; path: string }, lang: Lang = DEFAULT_LANG): Record<string, unknown> {
  const sectionLabel = site.menu.find((l) => l.href.replace(/\/$/, "") === section)?.label;
  const items = [
    { name: "Palazzo Gualbes", path: "/" },
    ...(sectionLabel ? [{ name: sectionLabel, path: section }] : []),
    current,
  ];
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: absoluteUrl(localizePath(it.path, lang)) })),
  };
}
