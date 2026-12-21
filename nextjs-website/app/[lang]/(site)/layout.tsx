import IconSprite from "@/components/site/IconSprite";
import Header from "@/components/site/Header";
import Footer from "@/components/site/Footer";
import BookingDialog from "@/components/site/BookingDialog";
import SmoothScroll from "@/components/motion/SmoothScroll";
import MotionProvider from "@/components/motion/MotionProvider";
import { getEnglishPaths, getSite, getSuites } from "@/lib/content";
import { langOf } from "@/lib/lang";
import { JsonLd, hotelSchema } from "@/components/seo/JsonLd";

export default async function SiteLayout({ children, params }: LayoutProps<"/[lang]">) {
  const lang = await langOf(params);
  // englishPaths: pagine che hanno la versione /en (serve al selettore di lingua)
  const [site, englishPaths, suites] = await Promise.all([getSite(lang), getEnglishPaths(), getSuites(lang)]);
  const cins = suites.flatMap((s) => (s.cin ? [{ title: s.title, cin: s.cin }] : []));
  return (
    <>
      <JsonLd data={hotelSchema(site, lang)} />
      <IconSprite />
      <Header site={site} englishPaths={englishPaths} />
      <main id="top" className="overflow-x-clip">{children}</main>
      <Footer site={site} cins={cins} />
      <BookingDialog />
      <SmoothScroll />
      <MotionProvider />
    </>
  );
}
