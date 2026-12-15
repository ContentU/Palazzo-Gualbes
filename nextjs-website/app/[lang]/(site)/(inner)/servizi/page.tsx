import { accents } from "@/lib/i18n";
import type { Metadata } from "next";
import AboutHero from "@/components/sections/AboutHero";
import AboutText from "@/components/sections/AboutText";
import Leaves from "@/components/sections/Leaves";
import InfoBlock from "@/components/sections/InfoBlock";
import { getServices, seoMeta } from "@/lib/content";
import { langOf, requireEnglish } from "@/lib/lang";

export async function generateMetadata({ params }: PageProps<"/[lang]/servizi">): Promise<Metadata> {
  const lang = await langOf(params);
  await requireEnglish(lang, "/servizi");
  return seoMeta((await getServices(lang)).seo, "Servizi", "/servizi", undefined, lang);
}

// stessa composizione di /il-palazzo: hero, blocco con CTA, gallery e testo, chiusura contatti
export default async function Servizi({ params }: PageProps<"/[lang]/servizi">) {
  const lang = await langOf(params);
  await requireEnglish(lang, "/servizi");
  const page = await getServices(lang);
  return (
    <>
      <AboutHero {...page.hero} />
      <AboutText {...page.text} accent={accents[lang].servizi} />
      <Leaves {...page.leaves} />
      <InfoBlock {...page.info} />
    </>
  );
}
