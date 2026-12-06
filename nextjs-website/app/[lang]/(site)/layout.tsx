import IconSprite from "@/components/site/IconSprite";
import Header from "@/components/site/Header";
import Footer from "@/components/site/Footer";
import BookingDialog from "@/components/site/BookingDialog";
import SmoothScroll from "@/components/motion/SmoothScroll";
import MotionProvider from "@/components/motion/MotionProvider";
import { getEnglishPaths, getSite } from "@/lib/content";
import { langOf } from "@/lib/lang";
import { JsonLd, hotelSchema } from "@/components/seo/JsonLd";

export default async function SiteLayout({ children, params }: LayoutProps<"/[lang]">) {
  const lang = await langOf(params);
  // englishPaths: pagine che hanno la versione /en (serve al selettore di lingua)
  const [site, englishPaths] = await Promise.all([getSite(lang), getEnglishPaths()]);
  return (
    <>
      <JsonLd data={hotelSchema(site, lang)} />
      <IconSprite />
      <Header site={site} englishPaths={englishPaths} />
      <main id="top" className="overflow-x-clip">{children}</main>
      <Footer site={site} />
      <BookingDialog />
      <SmoothScroll />
      <MotionProvider />
    </>
  );
}
