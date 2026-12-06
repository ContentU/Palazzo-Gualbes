import type { Metadata } from "next";
import PageTitle from "@/components/sections/PageTitle";
import JournalFilters from "@/components/sections/JournalFilters";
import FeaturedArticle from "@/components/sections/FeaturedArticle";
import { getArticles, getCategories, getJournal, seoMeta } from "@/lib/content";
import { langOf, requireEnglish } from "@/lib/lang";

export async function generateMetadata({ params }: PageProps<"/[lang]/journal">): Promise<Metadata> {
  const lang = await langOf(params);
  await requireEnglish(lang, "/journal");
  return seoMeta((await getJournal(lang)).seo, "Journal", "/journal", undefined, lang);
}

export default async function Journal({ params }: PageProps<"/[lang]/journal">) {
  const lang = await langOf(params);
  await requireEnglish(lang, "/journal");
  const [page, articles, categories] = await Promise.all([getJournal(lang), getArticles(lang), getCategories(lang)]);
  // in evidenza: quello scelto in Studio, altrimenti nessuno (il Journal può essere vuoto)
  const featured = articles.find((a) => a.slug === page.featured);
  const cat = (slug: string) => categories.find((c) => c.slug === slug)?.title ?? slug;
  return (
    <>
      <PageTitle title={page.title} lead={page.lead} className="pb-[clamp(30px,4vw,60px)]" />
      <JournalFilters
        categories={categories}
        articles={articles.filter((a) => a !== featured)}
        featured={featured && <FeaturedArticle article={featured} category={cat(featured.category)} />}
      />
    </>
  );
}
