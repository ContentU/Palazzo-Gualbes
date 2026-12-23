import { test } from "node:test";
import assert from "node:assert/strict";
import { auditPage, auditRobots, hreflangReciprocity, internalPaths, italianRatio, parseHtml } from "../scripts/seo-audit.mjs";

const O = "https://www.palazzogualbes.it";
const page = ({ lang = "it", path = "/camere/suite-deluxe", robots = "noindex, nofollow", alt = true, h1 = 1, ld = "" } = {}) => `<!DOCTYPE html>
<html lang="${lang}"><head><title>Suite Deluxe con terrazza e idromassaggio a Palermo</title>
<meta name="description" content="Suite Deluxe a Palazzo Gualbes: terrazza privata con vasca idromassaggio nel centro storico di Palermo."/>
<meta name="robots" content="${robots}"/><link rel="canonical" href="${O}${path}"/>
<link rel="alternate" hreflang="it" href="${O}/camere/suite-deluxe"/><link rel="alternate" hreflang="en" href="${O}/en/camere/suite-deluxe"/>
<link rel="alternate" hreflang="x-default" href="${O}/camere/suite-deluxe"/>
<meta property="og:title" content="t"/><meta property="og:description" content="d"/><meta property="og:url" content="${O}${path}"/>
<meta property="og:image" content="i"/><meta property="og:locale" content="${lang === "en" ? "en_GB" : "it_IT"}"/><meta name="twitter:card" content="summary_large_image"/>
<script type="application/ld+json">{"@type":"Hotel","@id":"${O}/#hotel","name":"Palazzo Gualbes","url":"${O}/","telephone":"+39","address":{"postalCode":"90134"},"inLanguage":"${lang}"}</script>
<script type="application/ld+json">{"@type":"HotelRoom","@id":"${O}/camere/suite-deluxe#room","name":"Suite","url":"${O}${path}","containedInPlace":{"@id":"${O}/#hotel"}}</script>${ld}
</head><body>${"<h1>Suite Deluxe</h1>".repeat(h1)}<h2>Spazi</h2><h4>Salto</h4><img src="/a.jpg"${alt ? ' alt="Terrazza"' : ""}/>
<a href="/camere">Camere</a><a href="/en/camere?x=1#y">EN</a><a href="https://instagram.com/x">ig</a><a href="/logo.svg">f</a></body></html>`;

test("parseHtml legge title, robots, canonical, hreflang, OG e JSON-LD", () => {
  const p = parseHtml(page());
  assert.equal(p.lang, "it");
  assert.equal(p.robots, "noindex, nofollow");
  assert.equal(p.canonical, `${O}/camere/suite-deluxe`);
  assert.deepEqual(Object.keys(p.alternates), ["it", "en", "x-default"]);
  assert.equal(p.jsonld.length, 2);
  assert.ok(p.jsonld.every((x: { ok: boolean }) => x.ok));
});

const stripProdOnly = (html: string) => html.replace(/<link rel="(canonical|alternate)"[^>]*>/g, "");

test("auditPage: pagina corretta in produzione non ha errori", () => {
  const r = auditPage({ path: "/camere/suite-deluxe", status: 200, headers: {}, html: page({ robots: "index, follow" }), expect: "production" });
  assert.deepEqual(r.errors, []);
  assert.ok(r.warnings.some((w: string) => w.includes("H2→H4")));
});

test("auditPage: noindex in produzione, H1 doppio, alt mancante, JSON-LD rotto, lang sbagliato", () => {
  const r = auditPage({ path: "/en/camere/suite-deluxe", status: 200, headers: {}, expect: "production",
    html: page({ path: "/en/camere/suite-deluxe", h1: 2, alt: false, ld: '<script type="application/ld+json">{oops</script>' }) });
  const all = r.errors.join(" | ");
  for (const s of ["produzione con noindex", "2 H1", "senza attributo alt", "JSON-LD non valido", 'html lang="it"', "og:locale it_IT"]) assert.match(all, new RegExp(s), s);
});

test("auditPage: in preview canonical e hreflang devono mancare", () => {
  assert.deepEqual(auditPage({ path: "/camere/suite-deluxe", status: 200, headers: {}, html: stripProdOnly(page()), expect: "preview" }).errors, []);
  assert.match(auditPage({ path: "/camere/suite-deluxe", status: 200, headers: {}, html: page(), expect: "preview" }).errors.join(), /solo in produzione/);
});

test("auditPage: indicizzabile in preview è un errore", () => {
  const r = auditPage({ path: "/camere/suite-deluxe", status: 200, headers: {}, html: page({ robots: "index, follow" }), expect: "preview" });
  assert.ok(r.errors.includes("preview indicizzabile: manca noindex"));
});

test("hreflang: reciprocità tra IT e EN", () => {
  const it = auditPage({ path: "/camere/suite-deluxe", status: 200, headers: {}, html: page({ robots: "index" }), expect: "production" });
  const en = auditPage({ path: "/en/camere/suite-deluxe", status: 200, headers: {}, html: page({ lang: "en", path: "/en/camere/suite-deluxe", robots: "index" }), expect: "production" });
  assert.deepEqual(hreflangReciprocity([it, en]), []);
  assert.match(hreflangReciprocity([it])[0], /non trovato/);
});

test("internalPaths: solo link interni, senza query, hash, file e host esterni", () => {
  assert.deepEqual(internalPaths(["/camere", "/en/camere?x=1#y", "https://instagram.com/x", "/logo.svg", "/journal/"], "https://x.netlify.app/"), ["/camere", "/en/camere", "/journal"]);
});

test("robots e sitemap: preview chiusa, produzione aperta con articoli solo se richiesti", () => {
  assert.deepEqual(auditRobots({ robots: "User-Agent: *\nDisallow: /\n", sitemap: "<urlset></urlset>", expect: "preview" }).errors, []);
  const prod = auditRobots({
    robots: "User-Agent: *\nAllow: /\nSitemap: https://www.palazzogualbes.it/sitemap.xml", expect: "production",
    sitemap: `<urlset><url><loc>${O}/</loc></url><url><loc>${O}/camere</loc></url></urlset>`, pages: ["/", "/camere", "/journal/x"],
  });
  assert.deepEqual(prod.errors, []);
  assert.match(auditRobots({ robots: "Disallow: /", sitemap: "", expect: "production", pages: ["/"] }).errors.join(), /blocca tutto/);
});

test("italianRatio distingue testo italiano da inglese", () => {
  assert.ok(italianRatio("La storia della casa e delle camere nella città") > 0.2);
  assert.equal(italianRatio("The history of the house and its rooms in the city"), 0);
});
