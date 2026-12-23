import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { evolve, bricolage } from "../fonts";
import { isPublicProduction, PUBLIC_SITE_URL } from "@/lib/seo";
import { LANGS, OG_LOCALE } from "@/lib/i18n";
import { langOf } from "@/lib/lang";
import { LangProvider } from "@/components/site/LangProvider";
import "../globals.css";

const COOKIE_SCRIPT_SRC = "https://cdn.cookie-script.com/s/dfa75f6c0dc391b90fce9355a66049ee.js";
const GTM_ID = "GTM-KHFBP8VQ";
// Tag Manager (con GA4) solo sul dominio vero: anteprime e netlify.app non sporcano le statistiche.
// Il consenso lo gestisce Cookie-Script (Google Consent Mode v2), caricato prima.
const GTM_SNIPPET = `if(/(^|\\.)palazzogualbes\\.it$/.test(location.hostname)){(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${GTM_ID}');}`;

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const lang = await langOf(params);
  const publicProduction = await isPublicProduction();
  return {
    metadataBase: publicProduction ? new URL(PUBLIC_SITE_URL) : undefined,
    title: { default: "Palazzo Gualbes", template: "%s · Palazzo Gualbes" },
    robots: { index: publicProduction, follow: publicProduction },
    openGraph: { siteName: "Palazzo Gualbes", locale: OG_LOCALE[lang], type: "website" },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Layout radice del sito pubblico: l'attributo lang segue il segmento [lang] (it senza prefisso, en sotto /en)
export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const lang = await langOf(params);
  return (
    <html lang={lang} suppressHydrationWarning className={`${evolve.variable} ${bricolage.variable}`}>
      <body>
        {/* banner cookie (Cookie-Script): prima di tutto il resto, la lingua la legge da <html lang> */}
        <Script src={COOKIE_SCRIPT_SRC} strategy="beforeInteractive" charSet="UTF-8" />
        <Script id="gtm" strategy="afterInteractive">{GTM_SNIPPET}</Script>
        <LangProvider lang={lang}>{children}</LangProvider>
      </body>
    </html>
  );
}
