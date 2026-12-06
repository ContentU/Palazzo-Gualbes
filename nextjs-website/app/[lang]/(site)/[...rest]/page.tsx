import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { langOf } from "@/lib/lang";

// Qualsiasi indirizzo sconosciuto: 404 dentro il layout del sito (con menu e footer) invece della pagina di errore standard
export const metadata: Metadata = { robots: { index: false, follow: false } };

export const instant = false;

// un solo percorso di esempio, così Next prepara la pagina; ogni altro indirizzo viene gestito a richiesta
export function generateStaticParams() {
  return [{ rest: ["non-trovata"] }];
}

export default async function CatchAll({ params }: { params: Promise<{ lang: string; rest: string[] }> }) {
  await langOf(params);
  notFound();
}
