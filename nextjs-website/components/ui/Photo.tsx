import Image from "next/image";

type Props = {
  src: string;
  alt: string;
  /** classe aspect-* (anche con prefissi lg:) */
  ratio?: string;
  warm?: boolean;
  hotspot?: { x: number; y: number };
  par?: number;
  reveal?: boolean;
  px?: boolean;
  sizes: string;
  priority?: boolean;
  className?: string;
  id?: string;
  /** classi extra per l'<img> (posizione, zoom al passaggio) */
  imgClass?: string;
  /** da mobile la foto esce dai margini della griglia e arriva a 8px dal bordo dello schermo (richiesta 14/12) */
  bleed?: boolean;
};

const BLEED = "max-lg:-mx-[calc(var(--spacing-gutter)-8px)] max-lg:w-[calc(100%+2*var(--spacing-gutter)-16px)] max-lg:max-w-none";

// Foto con segnaposto a grana (.ph / .ph__in della demo)
export default function Photo({ src, alt, ratio = "", warm, hotspot, par, reveal, px, sizes, priority, className = "", id, imgClass = "", bleed }: Props) {
  return (
    <div
      id={id}
      className={`relative max-w-full overflow-hidden bg-placeholder ${ratio} ${className} ${bleed ? BLEED : ""}`}
      data-par={par}
      data-reveal={reveal ? "" : undefined}
      data-px={px ? "" : undefined}
    >
      <div data-ph-in className={`absolute -inset-[10%] will-change-transform ${warm ? "grain-warm" : "grain"}`}>
        <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className={`object-cover ${imgClass}`} style={hotspot && { objectPosition: `${hotspot.x * 100}% ${hotspot.y * 100}%` }} />
      </div>
    </div>
  );
}
