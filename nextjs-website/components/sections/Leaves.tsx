import Photo from "@/components/ui/Photo";
import MoreLink from "@/components/ui/MoreLink";
import Text from "@/components/ui/Text";
import type { LeavesData } from "@/content/types";

// .leaves: due foto e testo (Il Palazzo, Camere, Servizi, Experience, La Storia); link facoltativo
export default function Leaves({ title, text, link, a, b }: LeavesData) {
  return (
    <section className="relative pb-section-sm">
      <div className="relative z-1 grid grid-cols-24 gap-x-grid">
        <Photo {...a} ratio="aspect-hero" par={-10} reveal sizes="(min-width: 901px) 33vw, 100vw" className="col-span-full mx-2 lg:mx-0 lg:col-[1/9] row-1 lg:mt-[clamp(14px,1.8vw,26px)]" />
        <Photo {...b} ratio="aspect-hero" par={-16} reveal sizes="(min-width: 901px) 37vw, 100vw" className="col-span-full mx-2 row-2 mt-2 lg:mx-0 lg:col-[16/-1] lg:row-1 lg:mt-[clamp(30px,4vw,60px)]" />
        <div className="col-[1/-1] px-gutter lg:px-0 lg:col-[8/19] row-3 lg:row-2 grid gap-[clamp(20px,2.4vw,34px)] mt-[clamp(32px,4.2vw,64px)]">
          <h2 data-words className="font-display font-semibold text-h4 tracking-tight text-balance text-red">{title}</h2>
          <Text data-fade text={text} />
          {link && <MoreLink href={link.href} fade>{link.label}</MoreLink>}
        </div>
      </div>
    </section>
  );
}
