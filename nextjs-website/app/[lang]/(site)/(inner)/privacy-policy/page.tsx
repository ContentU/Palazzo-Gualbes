import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PageTitle from "@/components/sections/PageTitle";
import ArticleBody from "@/components/sections/ArticleBody";
import { getPrivacyPage, seoMeta } from "@/lib/content";
import { langOf, requireEnglish } from "@/lib/lang";

export async function generateMetadata({ params }: PageProps<"/[lang]/privacy-policy">): Promise<Metadata> {
  const lang = await langOf(params);
  await requireEnglish(lang, "/privacy-policy");
  const page = await getPrivacyPage(lang);
  return seoMeta(page?.seo, page?.title || "Privacy Policy", "/privacy-policy", undefined, lang);
}

export default async function PrivacyPolicy({ params }: PageProps<"/[lang]/privacy-policy">) {
  const lang = await langOf(params);
  await requireEnglish(lang, "/privacy-policy");
  const page = await getPrivacyPage(lang);
  if (!page) notFound();
  return (
    <>
      <PageTitle title={page.title || "Privacy Policy"} lead={page.lead || ""} />
      {!!page.body?.length && <ArticleBody body={page.body} />}
    </>
  );
}
