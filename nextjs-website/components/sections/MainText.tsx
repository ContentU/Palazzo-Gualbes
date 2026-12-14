import type { ReactNode } from "react";
import Photo from "@/components/ui/Photo";
import MoreLink from "@/components/ui/MoreLink";
import Text from "@/components/ui/Text";
import type { MainTextData } from "@/content/types";

type Props = MainTextData & { children?: ReactNode };

// .ed + .mt__*: titolo, collage di tre foto e testo (home e Il Palazzo)
export default function MainText({ title, text, link, big, small, tiny, accent, children }: Props) {
  return (
    <section id="palazzo" className="py-section-lg">
      <div className="grid grid-cols-24 gap-x-grid px-gutter items-start">
        <h2 data-words className="col-span-full mb-9 lg:col-[1/9] lg:row-1 lg:self-center lg:pl-[1%] lg:mb-0 font-display font-semibold text-h4 tracking-tight text-balance text-red">
          {title}
        </h2>
        <Photo {...big} ratio="aspect-hero" par={8} reveal bleed sizes="(min-width: 901px) 62vw, 100vw" className="col-span-full lg:col-[10/-1] lg:row-1" />
        <Photo {...small} ratio="aspect-portrait" par={-12} reveal bleed sizes="(min-width: 901px) 30vw, 100vw" className="col-span-full mt-2 lg:col-[1/9] lg:row-2 lg:-mt-[1vw]" />
        <div className="col-span-full mt-10 lg:col-[10/21] lg:row-2 lg:mt-[clamp(40px,12vw,180px)] grid gap-stack-md">
          <Text data-fade className="leading-[1.3]" text={text} />
          {link && <MoreLink href={link.href} fade>{link.label}</MoreLink>}
        </div>
        {accent?.length === 2 && (
          // Scritta decorativa nel bianco a sinistra dell'ultima foto: maiuscolo pieno + corsivo minuscolo, che scorrono in versi opposti
          <p aria-hidden="true" className="col-span-full mt-12 lg:col-[2/18] lg:row-3 lg:self-center lg:mt-0 font-display text-red leading-[.92] tracking-tight select-none pointer-events-none">
            <span data-slide="-6" className="block font-black uppercase text-[length:clamp(2.4rem,11vw,7.2rem)]">{accent[0]}</span>
            <span data-slide="8" className="block pl-[.9em] font-book italic lowercase text-[length:clamp(2.6rem,12vw,8rem)]">{accent[1]}</span>
          </p>
        )}
        <Photo {...tiny} ratio="aspect-portrait" par={-18} reveal bleed sizes="(min-width: 901px) 26vw, 100vw" className="col-span-full mt-10 lg:col-[18/-1] lg:row-3 lg:mt-[clamp(-40px,-1vw,0px)]" />
      </div>
      {children}
    </section>
  );
}
