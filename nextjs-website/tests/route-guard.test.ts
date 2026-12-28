import { test } from "node:test";
import assert from "node:assert/strict";
import { classify, getManifest, GUEST_GUIDE_PATH, isNotFound, MANIFEST_QUERY, resetManifestCache, type Manifest } from "@/lib/route-guard";

const manifest: Manifest = {
  pages: ["homePage", "aboutPage", "roomsPage", "contactPage"],
  suites: [{ s: "suite-deluxe", en: true }, { s: "suite-premium", en: false }],
  articles: [{ s: "mercato-del-capo-guida", en: true }, { s: "solo-italiano", en: false }],
};

test("classify: pagine fisse, suite, articoli, URL impossibili", () => {
  assert.deepEqual(classify("/"), { kind: "page", lang: "it", path: "/" });
  assert.deepEqual(classify("/en"), { kind: "page", lang: "en", path: "/" });
  assert.deepEqual(classify("/en/contatti"), { kind: "page", lang: "en", path: "/contatti" });
  assert.deepEqual(classify("/camere/suite-deluxe"), { kind: "suite", lang: "it", slug: "suite-deluxe" });
  assert.deepEqual(classify("/en/journal/mercato-del-capo-guida"), { kind: "article", lang: "en", slug: "mercato-del-capo-guida" });
  for (const p of ["/abc", "/en/abc", "/camere/suite-deluxe/extra", "/xx/camere", "/journal/a/b", "/non-trovata", "/camere/%E0%A4%A"]) {
    assert.equal(classify(p).kind, "invalid", p);
  }
});

test("isNotFound: 404 per URL sconosciuti, slug inesistenti e pagine /en non tradotte", () => {
  for (const ok of ["/", "/il-palazzo", "/la-storia", "/servizi", "/camere/suite-deluxe", "/camere/suite-premium", "/journal/solo-italiano",
    "/en", "/en/il-palazzo", "/en/camere/suite-deluxe", "/en/journal/mercato-del-capo-guida"]) {
    assert.equal(isNotFound(ok, manifest), false, ok);
  }
  for (const ko of ["/abc", "/en/abc", "/camere/inesistente", "/en/camere/inesistente", "/journal/inesistente", "/en/journal/inesistente",
    "/en/camere/suite-premium", "/en/journal/solo-italiano", "/en/la-storia", "/en/servizi"]) {
    assert.equal(isNotFound(ko, manifest), true, ko);
  }
});

test("isNotFound senza manifest: decide solo sulla forma, non blocca mai una pagina possibile", () => {
  assert.equal(isNotFound("/abc", null), true);
  assert.equal(isNotFound("/camere/qualsiasi", null), false);
  assert.equal(isNotFound("/en/la-storia", null), false);
});

test("getManifest: cache di 60 s, ultimo valore noto se Sanity non risponde", async () => {
  process.env.NEXT_PUBLIC_SANITY_PROJECT_ID = "test";
  process.env.NEXT_PUBLIC_SANITY_DATASET = "production";
  resetManifestCache();
  let calls = 0;
  const ok = (async () => { calls++; return new Response(JSON.stringify({ result: manifest })); }) as typeof fetch;
  const down = (async () => { calls++; throw new Error("down"); }) as typeof fetch;
  assert.deepEqual(await getManifest(ok, Date.now()), manifest);
  assert.deepEqual(await getManifest(ok, Date.now()), manifest);
  assert.equal(calls, 1);
  assert.deepEqual(await getManifest(down, Date.now() + 61_000), manifest);
  resetManifestCache();
  assert.equal(await getManifest(down, Date.now()), null);
  assert.match(MANIFEST_QUERY, /seo\.title_en/);
});

test("guida ospite: solo con il codice giusto, in italiano e in inglese", () => {
  assert.deepEqual(classify(GUEST_GUIDE_PATH), { kind: "guide", lang: "it" });
  assert.deepEqual(classify(`/en${GUEST_GUIDE_PATH}`), { kind: "guide", lang: "en" });
  for (const ok of [GUEST_GUIDE_PATH, `/en${GUEST_GUIDE_PATH}`]) {
    assert.equal(isNotFound(ok, manifest), false, ok);
    assert.equal(isNotFound(ok, null), false, ok);
  }
  for (const ko of ["/benvenuto", "/benvenuto/sbagliato", "/en/benvenuto/sbagliato", `${GUEST_GUIDE_PATH}/extra`]) {
    assert.equal(isNotFound(ko, manifest), true, ko);
  }
});
