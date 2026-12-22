#!/usr/bin/env node
// Audit SEO/GEO del sito pubblico: crawl IT/EN a partire dalla home e dal menu, poi controlli per ogni URL.
//
//   node scripts/seo-audit.mjs https://deploy-preview-4--palazzogualbes.netlify.app            (attesa: preview)
//   node scripts/seo-audit.mjs https://www.palazzogualbes.it --expect production [--journal]
//   aggiungere --json per l'output completo
//
// preview    → noindex ovunque, robots.txt "Disallow: /", sitemap vuota
// production → index/follow, robots.txt con Sitemap, sitemap con tutte le pagine (articoli solo con --journal,
//              cioè SEO_INCLUDE_JOURNAL_ARTICLES=true)
// Esce con codice 1 se trova errori. Le funzioni pure sono esportate e testate in tests/seo-audit.test.ts.
// Nessuna dipendenza: solo fetch di Node ≥ 20.

export const CANONICAL_ORIGIN = "https://www.palazzogualbes.it";
/** URL che devono rispondere 404 (controllo dei soft 404) */
export const MUST_404 = [
  "/questa-pagina-non-esiste", "/en/this-page-does-not-exist", "/camere/inesistente", "/en/camere/inesistente",
  "/journal/inesistente", "/en/journal/inesistente", "/camere/suite-deluxe/extra", "/xx/camere",
];
/** redirect attesi: [da, a, status] */
export const REDIRECTS = [
  ["/it", "/", 308], ["/it/camere", "/camere", 308],
  ["/camere/family-suite", "/camere/suite-deluxe", 308], ["/en/camere/family-suite", "/en/camere/suite-deluxe", 308],
];

const decode = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const attr = (tag, name) => {
  const m = new RegExp(`\\s${name}=(?:"([^"]*)"|'([^']*)')`, "i").exec(tag);
  return m ? decode(m[1] ?? m[2]) : undefined;
};
const tags = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, "gi"))].map((m) => m[0]);
const text = (s) => decode(s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

/** lingua attesa dal percorso: /en… inglese, il resto italiano */
export const langOfPath = (path) => (path === "/en" || path.startsWith("/en/") ? "en" : "it");

/** estrae dall'HTML tutto ciò che serve all'audit */
export function parseHtml(html) {
  const metas = tags(html, "meta");
  const meta = (key, val) => metas.find((t) => (attr(t, key) ?? "").toLowerCase() === val);
  const links = tags(html, "link");
  const ld = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => {
    try { return { ok: true, data: JSON.parse(m[1]) }; } catch (e) { return { ok: false, error: String(e) }; }
  });
  const headings = [...html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => ({ level: Number(m[1]), text: text(m[2]) }));
  const body = /<body[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ?? html;
  return {
    lang: attr(/<html\b[^>]*>/i.exec(html)?.[0] ?? "", "lang"),
    title: decode(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "").trim(),
    description: attr(meta("name", "description") ?? "", "content"),
    robots: attr(meta("name", "robots") ?? "", "content"),
    canonical: attr(links.find((t) => attr(t, "rel") === "canonical") ?? "", "href"),
    alternates: Object.fromEntries(links.filter((t) => attr(t, "rel") === "alternate" && attr(t, "hreflang")).map((t) => [attr(t, "hreflang"), attr(t, "href")])),
    og: Object.fromEntries(metas.filter((t) => (attr(t, "property") ?? "").startsWith("og:")).map((t) => [attr(t, "property"), attr(t, "content")])),
    twitter: Object.fromEntries(metas.filter((t) => (attr(t, "name") ?? "").startsWith("twitter:")).map((t) => [attr(t, "name"), attr(t, "content")])),
    jsonld: ld,
    headings,
    images: tags(body, "img").map((t) => ({ src: attr(t, "src"), alt: attr(t, "alt") })),
    hrefs: tags(body, "a").map((t) => attr(t, "href")).filter(Boolean),
    text: text(body),
    isErrorShell: /<html[^>]*id="__next_error__"/.test(html),
  };
}

const IT_WORDS = /\b(della|delle|degli|nella|nelle|sono|anche|questo|questa|perché|dove|ogni|siamo|camere|soggiorno)\b/gi;
/** quota di parole italiane tipiche in un testo che dovrebbe essere inglese (0..1) */
export function italianRatio(s) {
  const words = s.split(/\s+/).filter((w) => /[a-zà-ù]/i.test(w));
  return words.length ? (s.match(IT_WORDS)?.length ?? 0) / words.length : 0;
}

/** tipi schema.org presenti (anche dentro @graph) */
export function ldTypes(jsonld) {
  const out = [];
  const walk = (n) => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (n && typeof n === "object") {
      if (n["@type"]) out.push(...[].concat(n["@type"]));
      if (n["@graph"]) walk(n["@graph"]);
    }
  };
  jsonld.filter((x) => x.ok).forEach((x) => walk(x.data));
  return out;
}

const REQUIRED_LD = {
  Hotel: ["@id", "name", "url", "address", "telephone"],
  HotelRoom: ["@id", "name", "url", "containedInPlace"],
  BlogPosting: ["@id", "headline", "url", "datePublished", "image", "publisher"],
  BreadcrumbList: ["itemListElement"],
};
/** proprietà consigliate ma assenti: segnalate come avvisi, non errori */
const RECOMMENDED_LD = {
  Hotel: ["image", "geo", "priceRange", "checkinTime", "checkoutTime", "amenityFeature"],
  HotelRoom: ["image", "occupancy", "bed", "amenityFeature", "floorSize"],
  BlogPosting: ["author", "dateModified"],
};

/**
 * controlli su una singola pagina valida.
 * expect: "preview" | "production"; path: percorso pubblico; headers: oggetto o Headers della risposta
 */
export function auditPage({ path, status, headers, html, expect, origin = CANONICAL_ORIGIN }) {
  const errors = [];
  const warnings = [];
  const get = (k) => (typeof headers?.get === "function" ? headers.get(k) : headers?.[k]) ?? undefined;
  const p = parseHtml(html);
  const lang = langOfPath(path);
  const expectedCanonical = origin + (path === "/" ? "/" : path);

  if (status !== 200) errors.push(`status ${status}`);
  if (p.isErrorShell) errors.push("pagina di errore servita al posto del contenuto");
  if (p.lang !== lang) errors.push(`html lang="${p.lang}" (atteso ${lang})`);
  if (!p.title) errors.push("title mancante");
  else if (p.title.length > 65) warnings.push(`title lungo (${p.title.length} caratteri)`);
  if (!p.description) errors.push("meta description mancante");
  else if (p.description.length < 70 || p.description.length > 170) warnings.push(`meta description di ${p.description.length} caratteri`);

  const h1 = p.headings.filter((h) => h.level === 1);
  if (h1.length !== 1) errors.push(`${h1.length} H1 (atteso 1)`);
  for (let i = 1; i < p.headings.length; i++) {
    if (p.headings[i].level > p.headings[i - 1].level + 1) {
      warnings.push(`salto di livello H${p.headings[i - 1].level}→H${p.headings[i].level} ("${p.headings[i].text.slice(0, 40)}")`);
    }
  }

  // canonical, hreflang, og:url e og:image escono solo in produzione (isPublicProduction): in preview devono mancare
  const prod = expect === "production";
  if (!prod) {
    if (p.canonical || Object.keys(p.alternates).length) errors.push("preview con canonical/hreflang (devono uscire solo in produzione)");
  } else if (!p.canonical) errors.push("canonical mancante");
  else if (p.canonical.replace(/\/$/, "") !== expectedCanonical.replace(/\/$/, "")) errors.push(`canonical ${p.canonical} (atteso ${expectedCanonical})`);

  const xRobots = get("x-robots-tag");
  const noindex = /noindex/i.test(p.robots ?? "") || /noindex/i.test(xRobots ?? "");
  if (expect === "preview" && !noindex) errors.push("preview indicizzabile: manca noindex");
  if (expect === "production" && noindex) errors.push(`produzione con noindex (meta: ${p.robots ?? "-"}, header: ${xRobots ?? "-"})`);

  const alt = p.alternates;
  if (!prod) {
    // niente da verificare: assenza già controllata sopra
  } else if (Object.keys(alt).length) {
    for (const k of ["it", "en", "x-default"]) if (!alt[k]) errors.push(`hreflang ${k} mancante`);
    if (alt[lang] && alt[lang].replace(/\/$/, "") !== expectedCanonical.replace(/\/$/, "")) errors.push(`hreflang ${lang} non punta a sé stessa (${alt[lang]})`);
    if (alt["x-default"] && alt.it && alt["x-default"] !== alt.it) warnings.push("x-default diverso dalla versione italiana");
  } else if (lang === "en") {
    errors.push("pagina inglese senza hreflang");
  } else {
    warnings.push("nessun hreflang (pagina solo italiana)");
  }

  for (const k of ["og:title", "og:locale"]) if (!p.og[k]) errors.push(`${k} mancante`);
  if (!p.og["og:description"]) warnings.push("og:description mancante");
  if (prod && !p.og["og:url"]) errors.push("og:url mancante");
  if (prod && !p.og["og:image"]) warnings.push("og:image mancante (anteprima social senza foto)");
  if (p.og["og:locale"] && !p.og["og:locale"].startsWith(lang)) errors.push(`og:locale ${p.og["og:locale"]} su pagina ${lang}`);
  if (!p.twitter["twitter:card"]) warnings.push("twitter:card mancante");

  for (const ld of p.jsonld) if (!ld.ok) errors.push(`JSON-LD non valido: ${ld.error}`);
  const nodes = [];
  const walk = (n) => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (n && typeof n === "object" && n["@type"]) nodes.push(n);
    if (n?.["@graph"]) walk(n["@graph"]);
  };
  p.jsonld.filter((x) => x.ok).forEach((x) => walk(x.data));
  for (const n of nodes) {
    for (const t of [].concat(n["@type"])) {
      for (const f of REQUIRED_LD[t] ?? []) if (n[f] == null) errors.push(`${t}: ${f} mancante`);
      for (const f of RECOMMENDED_LD[t] ?? []) if (n[f] == null) warnings.push(`${t}: ${f} assente`);
      if (t === "Hotel" && !n.address?.postalCode) warnings.push("Hotel: postalCode assente");
      if (n.inLanguage && !String(n.inLanguage).startsWith(lang)) errors.push(`${t}: inLanguage ${n.inLanguage} su pagina ${lang}`);
    }
  }
  const types = nodes.flatMap((n) => [].concat(n["@type"]));
  if (!types.includes("Hotel")) errors.push("JSON-LD Hotel assente");
  if (/^\/(en\/)?camere\/[^/]+$/.test(path) && !types.includes("HotelRoom")) errors.push("JSON-LD HotelRoom assente");
  if (/^\/(en\/)?journal\/[^/]+$/.test(path) && !types.includes("BlogPosting")) errors.push("JSON-LD BlogPosting assente");

  const noAlt = p.images.filter((i) => i.alt == null);
  if (noAlt.length) errors.push(`${noAlt.length} immagini senza attributo alt`);
  const emptyAlt = p.images.filter((i) => i.alt === "");
  if (emptyAlt.length) warnings.push(`${emptyAlt.length} immagini con alt vuoto (ok solo se decorative)`);

  if (lang === "en") {
    const r = italianRatio(p.text);
    if (r > 0.02) warnings.push(`testo in italiano sulla pagina inglese? (${(r * 100).toFixed(1)}% parole italiane tipiche)`);
  }
  return { path, status, errors, warnings, parsed: p, ldNodes: nodes };
}

/** link interni pubblici, normalizzati (senza query/hash, senza slash finale) */
export function internalPaths(hrefs, base) {
  const out = new Set();
  for (const h of hrefs) {
    let u;
    try { u = new URL(h, base); } catch { continue; }
    if (u.origin !== new URL(base).origin) continue;
    if (/^\/(api|studio|_next)\b/.test(u.pathname) || /\.[a-z0-9]+$/i.test(u.pathname)) continue;
    out.add(u.pathname.replace(/(.)\/$/, "$1"));
  }
  return [...out];
}

/** reciprocità hreflang tra pagine auditate: se A dichiara B, B deve dichiarare A */
export function hreflangReciprocity(results, origin = CANONICAL_ORIGIN) {
  const byPath = new Map(results.map((r) => [r.path, r]));
  const issues = [];
  for (const r of results) {
    for (const [hl, href] of Object.entries(r.parsed.alternates)) {
      if (hl === "x-default") continue;
      const other = href.replace(origin, "") || "/";
      if (other === r.path) continue;
      const o = byPath.get(other);
      if (!o) { issues.push(`${r.path}: hreflang ${hl} → ${other} non trovato nel crawl`); continue; }
      const back = Object.values(o.parsed.alternates).map((h) => h.replace(origin, "") || "/");
      if (!back.includes(r.path)) issues.push(`${r.path} ↔ ${other}: hreflang non reciproco`);
    }
  }
  return issues;
}

/**
 * robots.txt e sitemap attesi
 * @param {{ robots: string, sitemap: string, expect: string, journal?: boolean, pages?: string[] }} input
 */
export function auditRobots({ robots, sitemap, expect, journal = false, pages = [] }) {
  const errors = [];
  const locs = [...(sitemap ?? "").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  if (expect === "preview") {
    if (!/Disallow:\s*\/\s*$/m.test(robots)) errors.push("robots.txt della preview non blocca tutto");
    if (locs.length) errors.push(`sitemap della preview con ${locs.length} URL (attesa vuota)`);
  } else {
    if (/Disallow:\s*\/\s*$/m.test(robots)) errors.push("robots.txt di produzione blocca tutto");
    if (!/Sitemap:\s*https:\/\/www\.palazzogualbes\.it\/sitemap\.xml/i.test(robots)) errors.push("robots.txt senza Sitemap");
    for (const p of pages) {
      const isArticle = /^\/(en\/)?journal\/[^/]+$/.test(p);
      const listed = locs.some((l) => l.replace(CANONICAL_ORIGIN, "").replace(/(.)\/$/, "$1") === p || (p === "/" && l === CANONICAL_ORIGIN + "/"));
      if (isArticle && !journal) { if (listed) errors.push(`articolo in sitemap senza SEO_INCLUDE_JOURNAL_ARTICLES: ${p}`); }
      else if (!listed) errors.push(`manca in sitemap: ${p}`);
    }
  }
  return { errors, count: locs.length };
}

async function main(argv) {
  const base = argv.find((a) => /^https?:\/\//.test(a))?.replace(/\/$/, "");
  if (!base) {
    console.error("uso: node scripts/seo-audit.mjs <base-url> [--expect preview|production] [--journal] [--json]");
    process.exit(2);
  }
  const expect = argv.includes("production") ? "production" : "preview";
  const journal = argv.includes("--journal");
  const fetchPage = (p, opts = {}) => fetch(base + p, { redirect: "manual", headers: { "user-agent": "palazzo-gualbes-seo-audit" }, ...opts });

  const queue = ["/", "/en"];
  const seen = new Set();
  const results = [];
  const broken = [];
  while (queue.length) {
    const path = queue.shift();
    if (seen.has(path)) continue;
    seen.add(path);
    const res = await fetchPage(path);
    if (res.status !== 200) { broken.push(`${path} → ${res.status} ${res.headers.get("location") ?? ""}`); continue; }
    const html = await res.text();
    const r = auditPage({ path, status: res.status, headers: res.headers, html, expect });
    results.push(r);
    for (const p of internalPaths(r.parsed.hrefs, base + path)) if (!seen.has(p)) queue.push(p);
  }

  const soft404 = [];
  for (const p of MUST_404) {
    const r = await fetchPage(p);
    if (r.status !== 404) soft404.push(`${p} → ${r.status}`);
  }
  const redirects = [];
  for (const [from, to, code] of REDIRECTS) {
    const r = await fetchPage(from);
    const loc = r.headers.get("location") ?? "";
    if (r.status !== code || new URL(loc, base).pathname !== to) redirects.push(`${from} → ${r.status} ${loc} (atteso ${code} ${to})`);
    else {
      const hop = await fetchPage(to);
      if (hop.status !== 200) redirects.push(`${from} → ${to} poi ${hop.status} (catena)`);
    }
  }
  const robots = auditRobots({
    robots: await (await fetchPage("/robots.txt")).text(),
    sitemap: await (await fetchPage("/sitemap.xml")).text(),
    expect, journal, pages: results.map((r) => r.path),
  });
  const reciprocity = hreflangReciprocity(results);

  const errorCount = results.reduce((n, r) => n + r.errors.length, 0) + broken.length + soft404.length + redirects.length + robots.errors.length + reciprocity.length;
  if (argv.includes("--json")) {
    console.log(JSON.stringify({ base, expect, pages: results.map(({ parsed, ldNodes, ...r }) => ({ ...r, title: parsed.title, h1: parsed.headings.find((h) => h.level === 1)?.text, canonical: parsed.canonical, robots: parsed.robots, hreflang: parsed.alternates, jsonld: ldNodes.map((n) => n["@type"]) })), broken, soft404, redirects, robots, reciprocity }, null, 2));
  } else {
    console.log(`SEO audit ${base} (atteso: ${expect}${expect === "production" ? `, articoli in sitemap: ${journal}` : ""}) — ${results.length} pagine`);
    for (const r of results) {
      const mark = r.errors.length ? "✗" : r.warnings.length ? "!" : "✓";
      console.log(`${mark} ${r.path}  ${r.parsed.title}`);
      for (const e of r.errors) console.log(`    errore: ${e}`);
      for (const w of [...new Set(r.warnings)]) console.log(`    avviso: ${w}`);
    }
    const section = (name, list) => list.length && console.log(`\n${name}:\n  ${list.join("\n  ")}`);
    section("Link interni rotti o rediretti", broken);
    section("Soft 404", soft404);
    section("Redirect", redirects);
    section("robots/sitemap", robots.errors);
    section("hreflang non reciproci", reciprocity);
    console.log(`\n${errorCount} errori. Sitemap: ${robots.count} URL.`);
  }
  process.exit(errorCount ? 1 : 0);
}

if (typeof process !== "undefined" && import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
