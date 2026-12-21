import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CANONICAL_HOST, isIndexable, PUBLIC_SITE_URL } from "@/lib/seo-gate";

test("indicizzazione solo con SEO_INDEXABLE=true E host canonico", () => {
  assert.equal(PUBLIC_SITE_URL, "https://www.palazzogualbes.it");
  assert.equal(isIndexable("true", CANONICAL_HOST), true);
  assert.equal(isIndexable("true", "www.palazzogualbes.it:443"), true);
  assert.equal(isIndexable("true", "WWW.PALAZZOGUALBES.IT"), true);
  for (const host of ["palazzogualbes.netlify.app", "main--palazzogualbes.netlify.app", "deploy-preview-3--palazzogualbes.netlify.app", "palazzogualbes.it", "www.palazzogualbes.it.evil.example", "www.palazzogualbes.it:8443", "www.palazzogualbes.it.", "x.www.palazzogualbes.it", "", null, undefined]) {
    assert.equal(isIndexable("true", host), false, String(host));
  }
  for (const flag of [undefined, "", "1", "TRUE", "yes", "false"]) assert.equal(isIndexable(flag, CANONICAL_HOST), false, String(flag));
});

test("robots, sitemap e meta robots passano tutti dal cancello isPublicProduction", () => {
  const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
  assert.match(read("app/robots.ts"), /if \(!\(await isPublicProduction\(\)\)\) \{\s*return \{ rules: \[\{ userAgent: "\*", disallow: "\/" \}\] \};/);
  assert.match(read("app/sitemap.ts"), /if \(!\(await isPublicProduction\(\)\)\) return \[\];/);
  assert.match(read("app/[lang]/layout.tsx"), /robots: \{ index: publicProduction, follow: publicProduction \}/);
  assert.match(read("lib/seo.ts"), /if \(process\.env\.SEO_INDEXABLE !== "true"\) return false;/);
});
