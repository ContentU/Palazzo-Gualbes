import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PageTitle from "@/components/sections/PageTitle";
import ArticleBody from "@/components/sections/ArticleBody";
import CookieReport from "@/components/sections/CookieReport";
import { getCookiePage, seoMeta } from "@/lib/content";
import { langOf, requireEnglish } from "@/lib/lang";

export async function generateMetadata({ params }: PageProps<"/[lang]/cookie-policy">): Promise<Metadata> {
  const lang = await langOf(params);
  await requireEnglish(lang, "/cookie-policy");
  const page = await getCookiePage(lang);
  return seoMeta(page?.seo, page?.title || "Cookie Policy", "/cookie-policy", undefined, lang);
}

export default async function CookiePolicy({ params }: PageProps<"/[lang]/cookie-policy">) {
  const lang = await langOf(params);
  await requireEnglish(lang, "/cookie-policy");
  const page = await getCookiePage(lang);
  if (!page) notFound();
  return (
    <>
      <PageTitle title={page.title || "Cookie Policy"} lead={page.lead || ""} />
      {!!page.body?.length && <ArticleBody body={page.body} />}
      <CookieReport src={page.reportScript} />
    </>
  );
}
