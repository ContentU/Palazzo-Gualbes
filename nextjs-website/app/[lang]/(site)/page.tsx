import type { Metadata } from "next";
import HeroHome from "@/components/sections/HeroHome";
import BookingBar from "@/components/sections/BookingBar";
import MainText from "@/components/sections/MainText";
import SuitesSlider from "@/components/sections/SuitesSlider";
import Services from "@/components/sections/Services";
import Experience from "@/components/sections/Experience";
import News from "@/components/sections/News";
import Recommended from "@/components/sections/Recommended";
import { getHome, seoMeta } from "@/lib/content";
import { langOf, requireEnglish } from "@/lib/lang";

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const lang = await langOf(params);
  await requireEnglish(lang, "/");
  return seoMeta((await getHome(lang)).seo, undefined, "/", undefined, lang);
}

export default async function Home({ params }: PageProps<"/[lang]">) {
  const lang = await langOf(params);
  await requireEnglish(lang, "/");
  const home = await getHome(lang);
  return (
    <>
      <HeroHome hero={home.hero} />
      <BookingBar />
      <MainText {...home.mainText} />
      <SuitesSlider {...home.suites} />
      <Services {...home.services} />
      <Experience {...home.experience} />
      <News {...home.news} />
      <Recommended {...home.recommended} />
    </>
  );
}
