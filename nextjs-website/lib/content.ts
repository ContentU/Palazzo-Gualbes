// Unico punto di accesso ai contenuti: query Sanity in cache, invalidate per tipo dal webhook (app/api/revalidate).
// Ogni lettura è per lingua: in "en" i campi "<nome>_en" sostituiscono quelli italiani quando sono compilati.
import { cacheLife, cacheTag } from "next/cache";
import type { QueryParams } from "next-sanity";
import { client } from "@/sanity/lib/client";
import { urlFor } from "@/sanity/lib/image";
import type { Metadata } from "next";
import { absoluteUrl, canonicalFor } from "@/lib/seo";
import type { CacheTag } from "@/lib/cache-tags";
import { EN_ARTICLE, EN_PAGE, PAGE_PATHS } from "@/lib/route-guard";
import { DATE_LOCALE, DEFAULT_LANG, LANGS, OG_LOCALE, localizePath, type Lang } from "@/lib/i18n";
import type {
  AboutPage, Article, ArticleBlock, Category, ContactPage, ExperiencePage, HomePage, JournalPage, RoomsPage, Seo, ServicesPage, SiteSettings, StoryPage, Suite,
} from "@/content/types";

const hasValue = (x: unknown) => (Array.isArray(x) ? x.length > 0 : typeof x === "string" ? x.trim() !== "" : x != null);

// Foto Sanity → Img dei componenti; via i campi di sistema (_key, _type…) che finirebbero come attributi HTML.
// In inglese: "<campo>_en" prende il posto di "<campo>" se compilato (anche nell'alt delle foto); i campi _en non escono mai.
function clean(v: unknown, lang: Lang): unknown {
  if (Array.isArray(v)) return v.map((x) => clean(x, lang));
  if (!v || typeof v !== "object") return v;
  const o = v as Record<string, unknown>;
  const pick = (k: string) => (lang === "en" && hasValue(o[`${k}_en`]) ? o[`${k}_en`] : o[k]);
  if (o._type === "photo")
    return { src: urlFor(o as Parameters<typeof urlFor>[0]).url(), alt: pick("alt"), warm: o.warm, hotspot: o.hotspot, ...(hasValue(pick("caption")) ? { caption: pick("caption") } : {}) };
  return Object.fromEntries(
    Object.keys(o)
      .filter((k) => !k.startsWith("_") && !k.endsWith("_en"))
      .map((k) => [k, clean(pick(k), lang)]),
  );
}

async function query<T>(groq: string, tags: CacheTag[], params: QueryParams = {}, lang: Lang = DEFAULT_LANG): Promise<T> {
  "use cache";
  cacheLife("max");
  cacheTag(...tags);
  return clean(await client.fetch(groq, params), lang) as T;
}

const page = <T>(type: CacheTag) => (lang: Lang = DEFAULT_LANG) => query<T>(`*[_id == $type][0]`, [type], { type }, lang);

// Contenuti pubblicabili in inglese: una pagina o suite ha la versione /en solo con il titolo SEO inglese compilato,
// un articolo con titolo e testo inglesi. Così non esistono mai pagine /en con testo italiano.
const en = (lang: Lang, cond: string) => (lang === "en" ? ` && ${cond}` : "");

// corpo dell'articolo: paragrafi → testo semplice (stessa proiezione per body e body_en)
const BODY = `{..., "type": select(_type == "block" => "p", _type), _type == "block" => {"text": pt::text(@)}}`;
const ARTICLE = `{
  ...,
  "slug": slug.current,
  "category": category->slug.current,
  "related": related[]->slug.current,
  body[]${BODY},
  body_en[]${BODY}
}`;
// "2026-10-12" → "12 ottobre 2026" / "12 October 2026"
const withDate = (lang: Lang) => (a: Article): Article => ({
  ...a,
  publishedAt: a.date,
  date: new Date(a.date).toLocaleDateString(DATE_LOCALE[lang], { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }),
});

export const getSite = page<SiteSettings>("siteSettings");
export const getHome = page<HomePage>("homePage");
export const getAbout = page<AboutPage>("aboutPage");
export const getRooms = page<RoomsPage>("roomsPage");
export const getServices = page<ServicesPage>("servicesPage");
export const getExperience = page<ExperiencePage>("experiencePage");
export const getStory = page<StoryPage>("storyPage");
export const getContact = page<ContactPage>("contactPage");

// Privacy e Cookie Policy: stesso corpo a paragrafi degli articoli
export type LegalPage = { seo?: Seo; title?: string; lead?: string; body?: ArticleBlock[]; reportScript?: string };
const legal = (type: "privacyPage" | "cookiePage") => (lang: Lang = DEFAULT_LANG) =>
  query<LegalPage | null>(`*[_id == $type][0]{..., body[]${BODY}, body_en[]${BODY}}`, [type], { type }, lang);
export const getPrivacyPage = legal("privacyPage");
export const getCookiePage = legal("cookiePage");
export const getJournal = (lang: Lang = DEFAULT_LANG) =>
  query<JournalPage>(`*[_id == "journalPage"][0]{..., "featured": featured->slug.current}`, ["journalPage", "article"], {}, lang);

// shortcut: suite e categorie in ordine di creazione; un campo "ordine" se l'editor deve poterle riordinare
export const getSuites = (lang: Lang = DEFAULT_LANG) =>
  query<Suite[]>(`*[_type == "suite"${en(lang, EN_PAGE)}] | order(_createdAt asc){..., "slug": slug.current}`, ["suite"], {}, lang);
export const getSuite = async (slug: string, lang: Lang = DEFAULT_LANG) => (await getSuites(lang)).find((s) => s.slug === slug);
export const getCategories = (lang: Lang = DEFAULT_LANG) =>
  query<Category[]>(
    `*[_type == "category"${en(lang, `defined(title_en) && title_en != ""`)}] | order(_createdAt asc){title, title_en, "slug": slug.current}`,
    ["category"],
    {},
    lang,
  );

export const getArticles = async (lang: Lang = DEFAULT_LANG) =>
  (await query<Article[]>(`*[_type == "article"${en(lang, EN_ARTICLE)}] | order(date desc)${ARTICLE}`, ["article", "category"], {}, lang)).map(withDate(lang));
export const getArticle = async (slug: string, lang: Lang = DEFAULT_LANG) => {
  const a = await query<Article | null>(
    `*[_type == "article" && slug.current == $slug${en(lang, EN_ARTICLE)}][0]${ARTICLE}`,
    ["article", "category"],
    { slug },
    lang,
  );
  return a ? withDate(lang)(a) : undefined;
};

// ——— Versione inglese: quali pagine esistono ———
/** percorsi italiani di riferimento ("/camere", "/camere/suite"…) che hanno anche la versione /en; solo contenuti pubblicati */
export async function getEnglishPaths(): Promise<string[]> {
  const r = await query<{ pages: string[]; suites: string[]; articles: string[] }>(
    `{
      "pages": *[_id in $ids && ${EN_PAGE}]._id,
      "suites": *[_type == "suite" && ${EN_PAGE}].slug.current,
      "articles": *[_type == "article" && ${EN_ARTICLE}].slug.current
    }`,
    [...(Object.keys(PAGE_PATHS) as CacheTag[]), "suite", "article"],
    { ids: Object.keys(PAGE_PATHS) },
  );
  return [
    ...r.pages.map((id) => PAGE_PATHS[id as keyof typeof PAGE_PATHS]),
    ...r.suites.map((s) => `/camere/${encodeURIComponent(s)}`),
    ...r.articles.map((s) => `/journal/${encodeURIComponent(s)}`),
  ];
}
export const isEnglishReady = async (path: string) => (await getEnglishPaths()).includes(path);

/** hreflang reciproci di una pagina, solo se esistono entrambe le versioni; "x-default" è l'italiano */
export async function alternateLanguages(path: string): Promise<Record<string, string> | undefined> {
  if (!(await isEnglishReady(path))) return undefined;
  return { it: absoluteUrl(path), en: absoluteUrl(localizePath(path, "en")), "x-default": absoluteUrl(path) };
}

// Meta della pagina dal campo SEO di Sanity; senza titolo SEO resta "<fallback> · Palazzo Gualbes"
// path: percorso italiano di riferimento (es. "/camere"); lang decide canonical e og:locale
export const seoMeta = async (
  seo: Seo | undefined,
  fallback?: string,
  path?: string,
  imageUrl?: string,
  lang: Lang = DEFAULT_LANG,
): Promise<Metadata> => {
  const canonical = path ? await canonicalFor(path, lang) : undefined;
  const languages = canonical && path ? await alternateLanguages(path) : undefined;
  const title = seo?.title || (fallback ? `${fallback} · Palazzo Gualbes` : "Palazzo Gualbes");
  const other = LANGS.find((l) => l !== lang)!;
  return {
    title: seo?.title ? { absolute: seo.title } : fallback,
    description: seo?.description,
    ...(canonical ? {
      alternates: { canonical, ...(languages ? { languages } : {}) },
      openGraph: {
        type: "website",
        locale: OG_LOCALE[lang],
        ...(languages ? { alternateLocale: [OG_LOCALE[other]] } : {}),
        siteName: "Palazzo Gualbes",
        title,
        ...(seo?.description ? { description: seo.description } : {}),
        url: canonical,
        ...(imageUrl ? { images: [{ url: imageUrl }] } : {}),
      },
    } : {}),
  };
};
