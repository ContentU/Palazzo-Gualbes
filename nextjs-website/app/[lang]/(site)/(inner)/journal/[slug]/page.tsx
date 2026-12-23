import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ArticleHead from "@/components/sections/ArticleHead";
import ArticleBody from "@/components/sections/ArticleBody";
import MoreArticles from "@/components/sections/MoreArticles";
import { getArticle, getArticles, getCategories, getSite, seoMeta } from "@/lib/content";
import { langOf, requireEnglish } from "@/lib/lang";
import { ui } from "@/lib/i18n";
import { JsonLd, articleSchema, breadcrumbSchema } from "@/components/seo/JsonLd";

// gli slug noti sono statici; uno sconosciuto attende il server e finisce in notFound()
export const instant = false;

// gli slug sono gli stessi in italiano e in inglese; in /en un articolo senza testo inglese risponde 404
export async function generateStaticParams() {
  return (await getArticles()).map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/journal/[slug]">): Promise<Metadata> {
  const lang = await langOf(params);
  const { slug } = await params;
  await requireEnglish(lang, `/journal/${encodeURIComponent(slug)}`);
  const article = await getArticle(slug, lang);
  if (!article) return { title: lang === "en" ? "Article not found" : "Articolo non trovato" };
  return seoMeta({ title: article.title, description: article.lead || article.excerpt }, undefined, `/journal/${encodeURIComponent(slug)}`, article.cover?.src, lang);
}

export default async function ArticlePage({ params }: PageProps<"/[lang]/journal/[slug]">) {
  const lang = await langOf(params);
  const { slug } = await params;
  await requireEnglish(lang, `/journal/${encodeURIComponent(slug)}`);
  const [article, articles, categories, site] = await Promise.all([getArticle(slug, lang), getArticles(lang), getCategories(lang), getSite(lang)]);
  if (!article) notFound();
  const cat = categories.find((c) => c.slug === article.category)?.title ?? article.category;
  const related = (article.related ?? []).map((s) => articles.find((a) => a.slug === s)).filter((a): a is NonNullable<typeof a> => !!a);
  return (
    <>
      <JsonLd data={articleSchema(article, lang)} />
      <JsonLd data={breadcrumbSchema(site, "/journal", { name: article.title, path: `/journal/${encodeURIComponent(slug)}` }, lang)} />
      <article>
        <ArticleHead article={article} category={cat} minRead={ui[lang].minRead} />
        {article.body && <ArticleBody body={article.body} />}
      </article>
      {related.length > 0 && <MoreArticles articles={related} categories={categories} />}
    </>
  );
}
