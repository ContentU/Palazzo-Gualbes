# Palazzo Gualbes — SEO/GEO prelaunch

This work is intentionally on the `seo-geo-prelaunch` branch for review only. **Do not merge or deploy before QA.**

## Agreed project facts
- Canonical production origin: `https://www.palazzogualbes.it`
- Current Netlify hostname: `https://palazzogualbes.netlify.app` (development/staging only)
- Structured-data business type: `Hotel` (project stakeholder decision)
- Contact destination: `info@palazzogualbes.it` (an email integration still needs to be configured)
- English website copy: translated as a separate review document in Google Drive `Palazzo Gualbes/WEB/Testi`; bilingual routing and Sanity localization are **not implemented in this PR**.
- Beddy improvements are post-launch. Nevertheless the existing booking link and end-to-end ability to book must be smoke-tested before public release.

## What this branch changes
- Production-aware robots metadata and robots.txt; staging continues to have `noindex` and `Disallow: /`.
- A dynamic sitemap drawing from Sanity and listing only sufficiently complete apartment detail pages.
- Canonical URLs and Open Graph title/description from existing Sanity SEO fields.
- Open Graph images for suites and blog articles.
- Schema.org `Hotel`, `HotelRoom`, and `BlogPosting` JSON-LD using confirmed CMS content without invented ratings or prices.
- Articles preserve their original publish date for structured metadata.

## Activation switch (IMPORTANT)
The code only permits indexing when **both** conditions are true:
1. `SEO_INDEXABLE=true` is set in the runtime environment;
2. The actual request host is `www.palazzogualbes.it`.

Even if the flag is true, Netlify's `palazzogualbes.netlify.app` alias remains `noindex` and disallowed in robots.txt. Confirm behavior on your actual Netlify routing setup before release. Configure production 301 redirects from `palazzogualbes.it` and noncanonical aliases to `www.palazzogualbes.it`.

## Journal readiness
Set `SEO_INCLUDE_JOURNAL_ARTICLES=true` **only** after all indexable blog articles are written, approved and published in Sanity. Until then, sitemap omits article URLs. This flag does **not** prevent discovery of draft/demo articles from links: editors must also remove or unpublish sample content and verify route access if necessary.

## Required QA before merge
1. Run `npm ci`, `npm run lint`, `npx tsc --noEmit`, `npm run build` inside `nextjs-website`.
2. Staging: inspect HTML for `noindex`; `/robots.txt` disallows all and `/sitemap.xml` has no entries.
3. Production preview with canonical Host + flag: inspect metadata and canonical on all routes, robots.txt allows public URLs, sitemap URLs point only at www domain and resolve 200.
4. Validate JSON-LD against Schema.org and Google's relevant validators. Confirm `Hotel` matches legal classification, contact/address and imagery.
5. Verify Sanity title/description/alt fields, correct suite names and room capacity.
6. Verify real contact-form delivery on the canonical domain after release (one controlled test, see `API-SECURITY.md`). The form sends real email only from the production deploy on `www.palazzogualbes.it`; staging aliases and previews answer `delivery_disabled`. This remains a **launch blocker** until verified.
7. Replace placeholder legal links `#top`, validate consent/cookie management, replace demo social/profile URLs.
8. Smoke-test Beddy booking on desktop and mobile before opening bookings, even if optimization is deferred.
9. Translate page content inside Sanity with approved English URLs and publish reciprocal hreflang only when both language versions exist.
10. Confirm translations and page structure with client. English draft: https://docs.google.com/document/d/1FPga72AgKlkq1xyoMz88-D7i4j3MzaD6Qv1FOW51wl4/edit

## Out of scope in this PR
Real form/email endpoint, Beddy optimization, Google Search Console/GMB connection, complete English routing/localization, legal copy, image licensing, measurement of Core Web Vitals.
