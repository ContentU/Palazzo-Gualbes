import type { Metadata, Viewport } from "next";
import { evolve, bricolage } from "./fonts";
import { isPublicProduction, PUBLIC_SITE_URL } from "@/lib/seo";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const publicProduction = await isPublicProduction();
  return {
    metadataBase: publicProduction ? new URL(PUBLIC_SITE_URL) : undefined,
    title: { default: "Palazzo Gualbes", template: "%s · Palazzo Gualbes" },
    robots: { index: publicProduction, follow: publicProduction },
    openGraph: { siteName: "Palazzo Gualbes", locale: "it_IT", type: "website" },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="it" suppressHydrationWarning className={`${evolve.variable} ${bricolage.variable}`}>
      <body>{children}</body>
    </html>
  );
}
