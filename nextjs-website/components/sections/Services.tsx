import Image from "next/image";
import Photo from "@/components/ui/Photo";
import MoreLink from "@/components/ui/MoreLink";
import Text from "@/components/ui/Text";
import type { ServicesData } from "@/content/types";

// .ed + .sv__*: servizi con collage
type Props = ServicesData & {
  /** elenco breve nel bianco in basso a sinistra (Home) */
  list?: string[];
  /** solo un fiore del brand nel bianco in basso a sinistra (pagine interne) */
  flower?: boolean;
};

export default function Services({ title, text, link, a, b, c, list, flower }: Props) {
  return (
    <section id="servizi" className="py-section-lg">
      <div className="grid grid-cols-24 gap-x-grid px-gutter items-start">
        {/* titolo in alto a sinistra, nel bianco sopra la seconda foto (richiesta cliente 11/12) */}
        {/* il box del titolo va dal bordo della sezione alla foto sotto, e il titolo sta al centro: stessa distanza sopra e sotto */}
        <div className="col-span-full mb-8 lg:col-[1/14] lg:row-1 lg:self-start lg:mb-0 lg:-mt-section-lg lg:h-[calc(var(--spacing-section-lg)+clamp(100px,22vw,320px))] lg:flex lg:items-center lg:pl-[1%] lg:pr-[4%] relative z-1">
          <h2 data-words className="font-display font-semibold text-h4 tracking-tight text-balance text-red">{title}</h2>
        </div>
        <Photo {...a} ratio="aspect-portrait-soft" par={-10} reveal bleed sizes="(min-width: 901px) 42vw, 100vw" className="col-span-full lg:col-[15/-1] lg:row-1" />
        <Photo {...b} ratio="aspect-portrait-soft" par={10} reveal sizes="(min-width: 901px) 38vw, 54vw" className="col-[1/14] -mt-10 lg:col-[1/10] lg:row-[1/3] lg:mt-[clamp(100px,22vw,320px)]" />
        <div className="col-span-full mt-10 lg:col-[11/21] lg:row-2 lg:mt-[clamp(32px,5vw,72px)] grid gap-stack-md">
          <Text data-fade className="leading-[1.3]" text={text} />
          {link && <MoreLink href={link.href} fade>{link.label}</MoreLink>}
        </div>
        {list?.length ? (
          // Prova 11/12: i servizi principali, numerati, nel bianco sotto la seconda foto
          <div className="relative isolate col-span-full mt-12 lg:col-[3/16] lg:row-3 lg:self-center lg:mt-0">
            <ol className="grid border-t border-ink/15">
              {list.map((item, i) => (
                <li key={item} data-fade className="flex items-baseline gap-[clamp(14px,2vw,28px)] py-[clamp(12px,1.4vw,20px)] border-b border-ink/15">
                  <span className="font-display font-black text-micro tracking-wide text-red tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                  <span className="font-display font-semibold text-h6 tracking-tight">{item}</span>
                </li>
              ))}
            </ol>
            <Image data-rot src="/images/fiore-rosso.webp" alt="" width={600} height={600} className="absolute -right-[4%] -bottom-[18%] -z-1 w-[clamp(72px,8vw,120px)] h-auto aspect-square object-contain opacity-90" />
          </div>
        ) : flower ? (
          <Image data-rot src="/images/fiore-rosso.webp" alt="" width={600} height={600} className="col-[2/9] mt-10 w-full max-w-[220px] h-auto aspect-square object-contain lg:col-[5/10] lg:row-3 lg:self-center lg:mt-0" />
        ) : null}
        <Photo {...c} ratio="aspect-portrait" par={-16} reveal sizes="(min-width: 901px) 26vw, 50vw" className="col-[13/-1] mt-10 lg:col-[19/-1] lg:row-3 lg:mt-5" />
      </div>
    </section>
  );
}
