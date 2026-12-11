import Photo from "@/components/ui/Photo";
import MoreLink from "@/components/ui/MoreLink";
import Text from "@/components/ui/Text";
import type { ServicesData } from "@/content/types";

// .ed + .sv__*: servizi con collage
export default function Services({ title, text, link, a, b, c }: ServicesData) {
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
        <Photo {...c} ratio="aspect-portrait" par={-16} reveal sizes="(min-width: 901px) 26vw, 50vw" className="col-[13/-1] mt-10 lg:col-[19/-1] lg:row-3 lg:mt-5" />
      </div>
    </section>
  );
}
