"use client";

import { useState } from "react";
import { useUi } from "@/components/site/LangProvider";
import MoreLink from "@/components/ui/MoreLink";

type Props = { title: string; street: string; city: string };

// Google Maps nella pagina Contatti (richiesta cliente 11/12).
// Privacy: l'iframe di Google (che imposta cookie di terze parti) si carica solo dopo il clic del visitatore.
// Nessuna chiave API: si usa l'embed pubblico di Google Maps.
export default function GoogleMap({ title, street, city }: Props) {
  const ui = useUi();
  const [on, setOn] = useState(false);
  const q = encodeURIComponent(`${title}, ${street}, ${city}`);

  return (
    <section aria-label={ui.map} className="px-gutter">
      <div className="relative overflow-hidden bg-ivory aspect-square sm:aspect-landscape lg:aspect-panorama">
        {on ? (
          <iframe
            title={`${ui.map} — ${title}`}
            src={`https://www.google.com/maps?q=${q}&z=16&output=embed`}
            className="absolute inset-0 size-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        ) : (
          <div className="absolute inset-0 grid place-content-center justify-items-center gap-4 p-6 text-center">
            <svg viewBox="-18 -52 36 52" aria-hidden="true" className="h-12 w-auto">
              <path d="M0,0 C-14,-18 -18,-26 -18,-34 A18,18 0 1 1 18,-34 C18,-26 14,-18 0,0Z" fill="#962C2C" />
              <circle cy="-34" r="6" fill="#FFF6E1" />
            </svg>
            <p className="font-display font-semibold text-h6 text-red">{title}</p>
            <p className="text-small">{street}, {city}</p>
            <button
              type="button"
              onClick={() => setOn(true)}
              className="mt-2 inline-flex items-center justify-center min-h-btn px-6 bg-olive text-ivory font-semibold text-caption uppercase tracking-wide transition-[background-color,transform] duration-200 hover:bg-olive-deep active:scale-[.97]"
            >
              {ui.mapShow}
            </button>
            <p className="max-w-[30em] text-micro text-ink/70">{ui.mapNotice}</p>
          </div>
        )}
      </div>
      <div className="mt-4 flex justify-end">
        <MoreLink href={`https://www.google.com/maps/search/?api=1&query=${q}`} external>{ui.mapOpen}</MoreLink>
      </div>
    </section>
  );
}
