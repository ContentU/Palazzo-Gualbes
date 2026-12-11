import { accents } from "@/lib/i18n";
import type { Metadata } from "next";
import AboutHero from "@/components/sections/AboutHero";
import AboutText from "@/components/sections/AboutText";
import Leaves from "@/components/sections/Leaves";
import Services from "@/components/sections/Services";
import SuiteIntro from "@/components/sections/SuiteIntro";
import InfoBlock from "@/components/sections/InfoBlock";
import { getStory, seoMeta } from "@/lib/content";
import { langOf, requireEnglish } from "@/lib/lang";

export async function generateMetadata({ params }: PageProps<"/[lang]/la-storia">): Promise<Metadata> {
  const lang = await langOf(params);
  await requireEnglish(lang, "/la-storia");
  return seoMeta((await getStory(lang)).seo, "La Storia", "/la-storia", undefined, lang);
}

// pagina storico-editoriale (link nel footer, non nel menu): sezioni editoriali già usate nelle altre pagine
export default async function LaStoria({ params }: PageProps<"/[lang]/la-storia">) {
  const lang = await langOf(params);
  await requireEnglish(lang, "/la-storia");
  const page = await getStory(lang);
  return (
    <>
      <AboutHero {...page.hero} />
      <AboutText {...page.origins} accent={accents[lang].storia} />
      <Leaves {...page.transformations} />
      <Services {...page.printing} flower />
      <SuiteIntro {...page.recovery} />
      <InfoBlock {...page.info} />
    </>
  );
}
