// Quali URL pubblici esistono davvero, deciso PRIMA del rendering (nel proxy).
//
// Perché: con cacheComponents Next invia subito la shell prerenderizzata con status 200; un notFound() che scatta
// dopo (slug sconosciuto, pagina /en non tradotta, URL inventato) mostra la pagina 404 ma lo status resta 200
// ("soft 404", vedi node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/loading.md → Status codes).
// La documentazione indica di fare il controllo nel proxy e riscrivere verso una route di not-found: qui la route è
// /[lang]/non-trovata, prerenderizzata in build con notFound() e quindi servita con un vero 404.
//
// Il modulo è puro (niente Next, niente client Sanity) per girare nel proxy e nei test.

export const PAGE_PATHS = {
  homePage: "/", aboutPage: "/il-palazzo", storyPage: "/la-storia", roomsPage: "/camere",
  servicesPage: "/servizi", experiencePage: "/experience", journalPage: "/journal", contactPage: "/contatti",
  privacyPage: "/privacy-policy", cookiePage: "/cookie-policy",
} as const;
export type PageId = keyof typeof PAGE_PATHS;

/**
 * Guida ospite: /benvenuto/<codice> e /en/benvenuto/<codice>. Non è in menu, sitemap né motori di ricerca;
 * la raggiunge solo chi riceve il link o il QR dopo la prenotazione. Il codice non è un segreto (il repo è
 * pubblico): serve a non rendere l'indirizzo indovinabile. Per cambiarlo basta modificarlo qui e rigenerare il QR.
 */
export const GUEST_GUIDE_CODE = "k7p3x9";
export const GUEST_GUIDE_PATH = `/benvenuto/${GUEST_GUIDE_CODE}`;

/** destinazione interna del 404: prerenderizzata dal catch-all app/[lang]/(site)/[...rest] */
export const NOT_FOUND_SEGMENT = "non-trovata";

/** stessi criteri di lib/content.ts: una pagina o suite esiste in inglese con il titolo SEO inglese, un articolo con titolo e testo */
export const EN_PAGE = `defined(seo.title_en) && seo.title_en != ""`;
export const EN_ARTICLE = `defined(title_en) && title_en != "" && count(body_en) > 0`;
export const MANIFEST_QUERY = `{
  "pages": *[_id in ${JSON.stringify(Object.keys(PAGE_PATHS))} && ${EN_PAGE}]._id,
  "suites": *[_type == "suite" && defined(slug.current)]{"s": slug.current, "en": ${EN_PAGE}},
  "articles": *[_type == "article" && defined(slug.current)]{"s": slug.current, "en": ${EN_ARTICLE}}
}`;

export type Manifest = { pages: string[]; suites: { s: string; en: boolean }[]; articles: { s: string; en: boolean }[] };

type Route =
  | { kind: "page"; lang: "it" | "en"; path: string }
  | { kind: "suite" | "article"; lang: "it" | "en"; slug: string }
  | { kind: "guide"; lang: "it" | "en" }
  | { kind: "invalid"; lang: "it" | "en" };

const STATIC = new Set<string>(Object.values(PAGE_PATHS));

/** classifica un pathname pubblico (già senza /it): pagina fissa, suite, articolo o URL che non può esistere */
export function classify(pathname: string): Route {
  const isEn = pathname === "/en" || pathname.startsWith("/en/");
  const lang = isEn ? "en" : "it";
  const path = (isEn ? pathname.slice(3) : pathname).replace(/\/+$/, "") || "/";
  if (STATIC.has(path)) return { kind: "page", lang, path };
  if (path === GUEST_GUIDE_PATH) return { kind: "guide", lang };
  const m = /^\/(camere|journal)\/([^/]+)$/.exec(path);
  if (m) {
    let slug: string;
    try { slug = decodeURIComponent(m[2]); } catch { return { kind: "invalid", lang }; }
    return { kind: m[1] === "camere" ? "suite" : "article", lang, slug };
  }
  return { kind: "invalid", lang };
}

/**
 * true se l'URL va servito come 404. Senza manifest (Sanity non raggiungibile) decide solo sulla forma dell'URL:
 * meglio un eventuale soft 404 che bloccare una pagina vera.
 */
export function isNotFound(pathname: string, manifest: Manifest | null): boolean {
  const r = classify(pathname);
  if (r.kind === "invalid") return true;
  if (r.kind === "guide" || !manifest) return false;
  if (r.kind === "page") {
    if (r.lang === "it") return false;
    const id = (Object.keys(PAGE_PATHS) as PageId[]).find((k) => PAGE_PATHS[k] === r.path)!;
    return !manifest.pages.includes(id);
  }
  const list = r.kind === "suite" ? manifest.suites : manifest.articles;
  const doc = list.find((d) => d.s === r.slug);
  return !doc || (r.lang === "en" && !doc.en);
}

// ——— manifest dal CDN di Sanity, tenuto in memoria per poco: ogni richiesta non deve aspettare Sanity ———
const TTL_MS = 60_000;
let cached: { at: number; data: Manifest } | null = null;
let pending: Promise<Manifest | null> | null = null;

export async function getManifest(fetcher: typeof fetch = fetch, now = Date.now()): Promise<Manifest | null> {
  if (cached && now - cached.at < TTL_MS) return cached.data;
  const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
  const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET;
  if (!projectId || !dataset) return cached?.data ?? null;
  const version = process.env.NEXT_PUBLIC_SANITY_API_VERSION || "2026-10-20";
  pending ??= (async () => {
    try {
      const url = `https://${projectId}.apicdn.sanity.io/v${version}/data/query/${dataset}?query=${encodeURIComponent(MANIFEST_QUERY)}`;
      const res = await fetcher(url, { signal: AbortSignal.timeout(1500) });
      if (!res.ok) return cached?.data ?? null;
      const { result } = (await res.json()) as { result: Manifest };
      cached = { at: Date.now(), data: result };
      return result;
    } catch {
      return cached?.data ?? null; // Sanity lento o giù: si usa l'ultimo manifest noto, altrimenti solo la forma dell'URL
    } finally {
      pending = null;
    }
  })();
  return pending;
}

/** solo per i test */
export function resetManifestCache() {
  cached = null;
  pending = null;
}
