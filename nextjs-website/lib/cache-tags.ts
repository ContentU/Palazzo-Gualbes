// Tutti i tag di cache usati da lib/content.ts (uno per tipo di documento Sanity, uguale a _type).
// Il webhook di revalidate accetta SOLO questi: un _type sconosciuto non invalida nulla.
export const CACHE_TAGS = [
  "siteSettings", "homePage", "aboutPage", "roomsPage", "servicesPage", "experiencePage", "storyPage", "contactPage",
  "journalPage", "privacyPage", "cookiePage", "suite", "category", "article",
] as const;
export type CacheTag = (typeof CACHE_TAGS)[number];
export const isCacheTag = (v: unknown): v is CacheTag => typeof v === "string" && (CACHE_TAGS as readonly string[]).includes(v);
