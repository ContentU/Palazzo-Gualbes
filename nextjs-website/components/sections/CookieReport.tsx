"use client";

import { useEffect, useRef } from "react";
import { useLang } from "@/components/site/LangProvider";

declare global {
  interface Window { CookieScript?: { instance?: { show?: () => void } } }
}

// Tabella dei cookie generata da Cookie-Script (report aggiornato dalle scansioni) + pulsante per rivedere il consenso
export default function CookieReport({ src }: { src?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const lang = useLang();
  useEffect(() => {
    if (!src || !box.current) return;
    const s = document.createElement("script");
    s.src = src;
    s.charset = "UTF-8";
    s.setAttribute("data-cookiescriptreport", "report");
    s.setAttribute("data-cs-lang", lang);
    box.current.appendChild(s);
    const el = box.current;
    return () => { el.innerHTML = ""; };
  }, [src, lang]);
  return (
    <section className="grid grid-cols-24 gap-x-grid px-gutter mt-[clamp(28px,3vw,48px)]">
      <div className="col-span-full lg:col-[8/19]">
        <button
          type="button"
          onClick={() => window.CookieScript?.instance?.show?.()}
          className="h-btn-sm px-4 border border-olive text-olive bg-transparent text-micro hover:bg-olive hover:text-ivory transition-colors"
        >
          {lang === "en" ? "Change cookie preferences" : "Modifica le preferenze sui cookie"}
        </button>
        <div ref={box} className="mt-8 text-small overflow-x-auto" />
      </div>
    </section>
  );
}
