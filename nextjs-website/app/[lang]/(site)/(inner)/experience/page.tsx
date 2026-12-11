import { accents } from "@/lib/i18n";
import type { Metadata } from "next";
import AboutHero from "@/components/sections/AboutHero";
import AboutText from "@/components/sections/AboutText";
import Leaves from "@/components/sections/Leaves";
import SuitesSlider from "@/components/sections/SuitesSlider";
import InfoBlock from "@/components/sections/InfoBlock";
import { getExperience, seoMeta } from "@/lib/content";
import { langOf, requireEnglish } from "@/lib/lang";

export async function generateMetadata({ params }: PageProps<"/[lang]/experience">): Promise<Metadata> {
  const lang = await langOf(params);
  await requireEnglish(lang, "/experience");
  return seoMeta((await getExperience(lang)).seo, "Experience", "/experience", undefined, lang);
}

// composizione di /il-palazzo + griglia delle attività (slider delle suite, card senza link) prima della chiusura
export default async function ExperiencePage({ params }: PageProps<"/[lang]/experience">) {
  const lang = await langOf(params);
  await requireEnglish(lang, "/experience");
  const page = await getExperience(lang);
  return (
    <>
      <AboutHero {...page.hero} />
      <AboutText {...page.text} accent={accents[lang].experience} />
      <Leaves {...page.leaves} />
      <SuitesSlider {...page.activities} />
      <InfoBlock {...page.info} />
    </>
  );
}
