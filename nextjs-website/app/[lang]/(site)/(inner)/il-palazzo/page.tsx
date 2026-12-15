import { accents } from "@/lib/i18n";
import type { Metadata } from "next";
import AboutHero from "@/components/sections/AboutHero";
import AboutText from "@/components/sections/AboutText";
import Leaves from "@/components/sections/Leaves";
import Services from "@/components/sections/Services";
import InfoBlock from "@/components/sections/InfoBlock";
import { getAbout, seoMeta } from "@/lib/content";
import { langOf, requireEnglish } from "@/lib/lang";

export async function generateMetadata({ params }: PageProps<"/[lang]/il-palazzo">): Promise<Metadata> {
  const lang = await langOf(params);
  await requireEnglish(lang, "/il-palazzo");
  return seoMeta((await getAbout(lang)).seo, "Il Palazzo", "/il-palazzo", undefined, lang);
}

// pagina master: Servizi ed Experience ne riprendono la composizione
export default async function IlPalazzo({ params }: PageProps<"/[lang]/il-palazzo">) {
  const lang = await langOf(params);
  await requireEnglish(lang, "/il-palazzo");
  const about = await getAbout(lang);
  return (
    <>
      <AboutHero {...about.hero} />
      <AboutText {...about.text} accent={accents[lang].palazzo} />
      <Leaves {...about.leaves} />
      <Services {...about.welcome} flower />
      <InfoBlock {...about.info} />
    </>
  );
}
