"use client";

import Button from "@/components/ui/Button";
import { useUi } from "@/components/site/LangProvider";

// 404 dentro il layout del sito (menu, footer, lingua): vale per gli URL sconosciuti e per le pagine /en non ancora pubblicate
export default function NotFound() {
  const ui = useUi();
  return (
    <section className="grid place-items-center text-center gap-6 px-gutter py-[clamp(120px,16vw,240px)]">
      <h1 className="font-display font-semibold text-h4 leading-none tracking-tight text-balance text-red">{ui.notFound.title}</h1>
      <p className="max-w-[34em]">{ui.notFound.text}</p>
      <div className="flex gap-4 flex-wrap justify-center">
        <Button href="/">{ui.notFound.home}</Button>
        <Button href="/contatti" variant="line">{ui.notFound.contacts}</Button>
      </div>
    </section>
  );
}
