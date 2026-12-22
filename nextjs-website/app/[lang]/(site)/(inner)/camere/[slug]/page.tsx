import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SuiteHero from "@/components/sections/SuiteHero";
import SuiteIntro from "@/components/sections/SuiteIntro";
import Stay from "@/components/sections/Stay";
import SuitesSlider from "@/components/sections/SuitesSlider";
import { getSite, getSuite, getSuites, seoMeta } from "@/lib/content";
import { langOf, requireEnglish } from "@/lib/lang";
import { breadcrumbSchema, JsonLd, roomSchema } from "@/components/seo/JsonLd";

// gli slug noti sono statici; uno sconosciuto attende il server e finisce in notFound()
export const instant = false;

// gli slug sono gli stessi in italiano e in inglese; in /en una suite senza testi inglesi risponde 404
export async function generateStaticParams() {
  return (await getSuites()).map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/camere/[slug]">): Promise<Metadata> {
  const lang = await langOf(params);
  const { slug } = await params;
  await requireEnglish(lang, `/camere/${encodeURIComponent(slug)}`);
  const suite = await getSuite(slug, lang);
  return seoMeta(suite?.seo, suite?.title, `/camere/${encodeURIComponent(slug)}`, suite?.cover?.src, lang);
}

export default async function SuitePage({ params }: PageProps<"/[lang]/camere/[slug]">) {
  const lang = await langOf(params);
  const { slug } = await params;
  await requireEnglish(lang, `/camere/${encodeURIComponent(slug)}`);
  const [suite, site] = await Promise.all([getSuite(slug, lang), getSite(lang)]);
  if (!suite) notFound();
  return (
    <>
      <JsonLd data={roomSchema(suite, lang)} />
      <JsonLd data={breadcrumbSchema(site, "/camere", { name: suite.title, path: `/camere/${encodeURIComponent(slug)}` }, lang)} />
      <SuiteHero {...suite} />
      <SuiteIntro intro={suite.intro} gallery={suite.gallery} />
      <Stay {...suite.stay} />
      <SuitesSlider {...suite.others} />
    </>
  );
}
