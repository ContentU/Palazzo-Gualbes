import type { Article, SiteSettings, Suite } from "@/content/types";
import { absoluteUrl } from "@/lib/seo";

const HOTEL_ID = absoluteUrl("/#hotel");

/** JSON-LD script output uses controlled CMS fields and JSON.stringify.
 * Escape < so even a malformed CMS value cannot break out of the tag.
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  const serialized = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serialized }} />;
}

export function hotelSchema(site: SiteSettings): Record<string, unknown> {
  const social = site.social
    .map((item) => item.href)
    .filter((href) => /^https:\/\//.test(href) && !/^https:\/\/(www\.)?(instagram|facebook)\.com\/?$/.test(href));
  return {
    "@context": "https://schema.org",
    "@type": "Hotel",
    "@id": HOTEL_ID,
    name: "Palazzo Gualbes",
    url: absoluteUrl("/"),
    description: "Appartamenti di design in un palazzo storico nel centro di Palermo.",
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

export function roomSchema(suite: Suite): Record<string, unknown> {
  const pageUrl = absoluteUrl(`/camere/${encodeURIComponent(suite.slug)}`);
  return {
    "@context": "https://schema.org",
    "@type": "HotelRoom",
    "@id": `${pageUrl}#room`,
    name: suite.title,
    description: suite.text,
    url: pageUrl,
    ...(suite.cover?.src ? { image: [suite.cover.src] } : {}),
    containedInPlace: { "@id": HOTEL_ID },
  };
}

export function articleSchema(article: Article): Record<string, unknown> {
  const pageUrl = absoluteUrl(`/journal/${encodeURIComponent(article.slug)}`);
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${pageUrl}#article`,
    headline: article.title,
    description: article.lead || article.excerpt,
    url: pageUrl,
    inLanguage: "it-IT",
    ...(article.publishedAt ? { datePublished: article.publishedAt } : {}),
    ...(article.cover?.src ? { image: [article.cover.src] } : {}),
    publisher: { "@id": HOTEL_ID },
    mainEntityOfPage: { "@type": "WebPage", "@id": pageUrl },
  };
}
