import Photo from "@/components/ui/Photo";
import Text from "@/components/ui/Text";
import type { HeroData } from "@/content/types";

// .ah: titolo che si sovrappone a due foto
export default function AboutHero({ title, a, b, text }: HeroData) {
  return (
    <section className="px-gutter">
      <h1 data-words className="relative z-2 font-display font-extrabold text-h2 leading-none tracking-tight text-balance text-red pl-[2%] -mb-[.12em]">{title}</h1>
      {/* da mobile: foto larga a tutto schermo, testo, poi la foto alta a destra (richiesta 11/12); da desktop le due foto affiancate */}
      <div className="grid grid-cols-24 gap-x-grid items-start">
        <Photo {...a} ratio="aspect-tall" par={-10} reveal bleed sizes="(min-width: 901px) 26vw, 100vw" className="order-3 col-span-full mt-stack-lg lg:order-none lg:col-[1/7] lg:row-1 lg:mt-0" />
        <Photo {...b} ratio="aspect-cinema" par={6} reveal bleed sizes="(min-width: 901px) 71vw, 100vw" className="order-1 col-span-full lg:order-none lg:col-[8/-1] lg:row-1" />
        <Text data-fade className="order-2 col-span-full mt-stack-md max-w-[34em] pl-[2%] lg:order-none lg:row-2" text={text} />
      </div>
    </section>
  );
}
