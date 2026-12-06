import type { Metadata, Viewport } from "next";
import { evolve, bricolage } from "../fonts";
import { isPublicProduction, PUBLIC_SITE_URL } from "@/lib/seo";
import { LANGS, OG_LOCALE } from "@/lib/i18n";
import { langOf } from "@/lib/lang";
import { LangProvider } from "@/components/site/LangProvider";
import "../globals.css";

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
        <LangProvider lang={lang}>{children}</LangProvider>
      </body>
    </html>
  );
}
