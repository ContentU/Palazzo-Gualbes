import { accents, servicesList } from "@/lib/i18n";
import type { Metadata } from "next";
import HeroHome from "@/components/sections/HeroHome";
import BookingBar from "@/components/sections/BookingBar";
import MainText from "@/components/sections/MainText";
import SuitesSlider from "@/components/sections/SuitesSlider";
import Services from "@/components/sections/Services";
import Experience from "@/components/sections/Experience";
import News from "@/components/sections/News";
import Recommended from "@/components/sections/Recommended";
import { getArticles, getHome, seoMeta } from "@/lib/content";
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
  // in inglese mostra solo le news il cui articolo esiste anche in inglese (altrimenti il link porterebbe a una 404)
  if (lang === "en" && home.news.posts?.length) {
    const have = new Set((await getArticles(lang)).map((a) => a.slug));
    const posts = home.news.posts.filter((p) => !p.href.includes("/journal/") || have.has(decodeURIComponent(p.href.split("/journal/")[1].split(/[/?#]/)[0])));
    home.news = { ...home.news, posts };
  }
  return (
    <>
      <HeroHome hero={home.hero} />
      <BookingBar />
      <MainText {...home.mainText} accent={accents[lang].home} />
      <SuitesSlider {...home.suites} />
      <Services {...home.services} list={servicesList[lang]} />
      <Experience {...home.experience} />
      <News {...home.news} />
      <Recommended {...home.recommended} />
    </>
  );
}
