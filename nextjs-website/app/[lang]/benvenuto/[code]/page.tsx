import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import Photo from "@/components/ui/Photo";
import { getArticles, getSite, getSuites } from "@/lib/content";
import { langOf } from "@/lib/lang";
import { localizePath } from "@/lib/i18n";
import { GUEST_GUIDE_CODE, GUEST_GUIDE_PATH } from "@/lib/route-guard";
import { guestGuide, type GuideItem, type GuideSection } from "@/content/guest";

// Guida ospite: fuori dal layout del sito (niente header con "Prenota", menu e footer). Mai indicizzata.
export function generateStaticParams() {
  return [{ code: GUEST_GUIDE_CODE }];
}

export async function generateMetadata({ params }: PageProps<"/[lang]/benvenuto/[code]">): Promise<Metadata> {
  const lang = await langOf(params);
  return {
    title: guestGuide[lang].seoTitle,
    robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
    referrer: "no-referrer",
  };
}

const MAP_HREF = "https://www.google.com/maps/search/?api=1&query=Palazzo+Gualbes+Via+del+Celso+31+Palermo";

function Todo({ label }: { label: string }) {
  return (
    <span className="ml-2 inline-block align-middle rounded-full border border-dashed border-red px-2 py-0.5 font-text text-[11px] font-semibold uppercase tracking-caps text-red">
      {label}
    </span>
  );
}

function Head({ s }: { s: GuideSection }) {
  return (
    <header className="grid gap-3 mb-stack-lg">
      <span className="font-display font-black text-micro tracking-caps text-red">{s.num}</span>
      <h2 className="font-display font-semibold text-h5 tracking-tight text-balance text-red">{s.title}</h2>
      {s.lead && <p className="max-w-[34em]">{s.lead}</p>}
    </header>
  );
}

function Items({ items, todo }: { items: GuideItem[]; todo: string }) {
  return (
    <dl className="border-t border-line">
      {items.map((it) => (
        <div key={it.title} className="grid gap-1.5 py-5 border-b border-line sm:grid-cols-[minmax(0,13em)_1fr] sm:gap-6">
          <dt className="font-display font-semibold text-micro tracking-caps uppercase text-red pt-1">{it.title}</dt>
          <dd className={`text-small leading-[1.5] ${it.todo ? "text-ink/70" : ""}`}>
            {it.text}
            {it.todo && <Todo label={todo} />}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const section = "px-gutter py-section-sm mx-auto max-w-[820px] scroll-mt-20";

export default async function GuestGuidePage({ params }: PageProps<"/[lang]/benvenuto/[code]">) {
  const lang = await langOf(params);
  const { code } = await params;
  if (code !== GUEST_GUIDE_CODE) notFound();
  const g = guestGuide[lang];
  const [site, suites, articles] = await Promise.all([getSite(lang), getSuites(lang), getArticles(lang)]);
  const tel = site.phone.href;
  const whatsapp = `https://wa.me/${tel.replace(/\D/g, "")}`;
  const instagram = site.social?.find((s) => /instagram/i.test(s.href));
  const cover = suites[0]?.gallery?.[0] ?? suites[0]?.cover;
  const sections = [g.arrival, g.directions, g.apartment, g.services, g.rules, g.city, g.useful];
  const other = lang === "it" ? "en" : "it";

  const actions = [
    { label: g.actions.whatsapp, href: whatsapp, ext: true },
    { label: g.actions.call, href: tel },
    { label: g.actions.map, href: MAP_HREF, ext: true },
    { label: g.actions.email, href: `mailto:${site.email}` },
  ];

  return (
    <main id="top" className="bg-white min-h-svh">
      {/* apertura: logo, saluto, azioni rapide */}
      <section className="bg-ivory">
        <div className="mx-auto max-w-[820px] px-gutter pt-[calc(env(safe-area-inset-top)+28px)] pb-stack-xl grid gap-stack-lg">
          <div className="flex items-center justify-between gap-4">
            <Image src="/logo.svg" alt="Palazzo Gualbes Design Apartments" width={274} height={49} priority className="h-[26px] w-auto lg:h-[34px]" />
            <Link href={localizePath(GUEST_GUIDE_PATH, other)} hrefLang={other} className="text-caption font-semibold tracking-wide text-olive bg-underline pb-0.5">
              {g.langSwitch}
            </Link>
          </div>
          <div className="grid gap-4">
            <span className="font-display font-semibold text-micro tracking-caps uppercase text-red">{g.eyebrow}</span>
            <h1 className="font-display font-semibold text-h3 tracking-tight text-balance text-red">{g.title}</h1>
            <p className="text-lead max-w-[30em]">{g.welcome}</p>
          </div>
          {cover && <Photo {...cover} ratio="aspect-landscape" sizes="(min-width: 901px) 760px, 100vw" priority bleed />}
          <nav aria-label={g.eyebrow} className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {actions.map((a) => (
              <a
                key={a.label}
                href={a.href}
                {...(a.ext ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className="flex h-btn items-center justify-center bg-olive text-ivory text-caption font-semibold uppercase tracking-wide transition-colors hover:bg-olive-deep"
              >
                {a.label}
              </a>
            ))}
          </nav>
        </div>
      </section>

      {/* indice: pulsanti che portano alle sezioni, scorrevoli su mobile */}
      <nav className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-line">
        <ul className="mx-auto max-w-[820px] flex gap-2 overflow-x-auto px-gutter py-3 [scrollbar-width:none]">
          {sections.map((s) => (
            <li key={s.id} className="shrink-0">
              <a href={`#${s.id}`} className="block rounded-full border border-ink/20 px-3.5 py-1.5 text-caption whitespace-nowrap hover:border-red hover:text-red">
                {s.nav}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <section id={g.arrival.id} className={section}>
        <Head s={g.arrival} />
        <Items items={g.arrival.items!} todo={g.todoLabel} />
      </section>

      <section id={g.directions.id} className={section}>
        <Head s={g.directions} />
        <p className="mb-stack-md font-display font-semibold text-h6 text-ink">
          {site.street}, {site.city}{" "}
          <a href={MAP_HREF} target="_blank" rel="noopener noreferrer" className="ml-1 font-text text-caption font-semibold tracking-wide text-olive bg-underline pb-0.5">
            {g.actions.map} ↗
          </a>
        </p>
        <Items items={g.directions.items!} todo={g.todoLabel} />
      </section>

      <section id={g.apartment.id} className={section}>
        <Head s={g.apartment} />
        <div className="mb-stack-lg">
          <Items items={[g.apartment.wifi]} todo={g.todoLabel} />
        </div>
        <div className="grid gap-stack-xl">
          {suites.map((s) => (
            <details key={s.slug} className="group border border-line" id={`app-${s.slug}`}>
              <summary className="flex cursor-pointer list-none items-center gap-4 p-4 [&::-webkit-details-marker]:hidden">
                {s.cover && <Photo {...s.cover} ratio="aspect-square" sizes="96px" className="w-20 shrink-0 sm:w-24" />}
                <span className="grid gap-1 min-w-0">
                  <span className="font-display font-semibold text-h6 text-red">{s.title}</span>
                  <span className="text-caption text-ink/75">{s.specs}</span>
                </span>
                <span aria-hidden="true" className="ml-auto text-h6 text-red transition-transform group-open:rotate-45">+</span>
              </summary>
              <div className="grid gap-5 px-4 pb-5">
                {s.stay?.features?.map((f) => (
                  <div key={f.label}>
                    <h3 className="font-display font-semibold text-micro tracking-caps uppercase text-red mb-2">{f.label}</h3>
                    <ul className="grid gap-1 text-small leading-[1.45] list-disc pl-5 marker:text-red">
                      {f.items.map((i) => <li key={i}>{i}</li>)}
                    </ul>
                  </div>
                ))}
                {s.cin && (
                  <p className="text-micro tracking-caps uppercase text-ink/70">
                    {g.apartment.cinLabel} {s.cin}
                  </p>
                )}
              </div>
            </details>
          ))}
        </div>
      </section>

      <section id={g.services.id} className={section}>
        <Head s={g.services} />
        <Items items={g.services.items!} todo={g.todoLabel} />
      </section>

      <section id={g.rules.id} className={section}>
        <Head s={g.rules} />
        <Items items={g.rules.items!} todo={g.todoLabel} />
      </section>

      <section id={g.city.id} className={`${section} max-w-none! px-0!`}>
        <div className="mx-auto max-w-[820px] px-gutter">
          <Head s={g.city} />
        </div>
        <ul className="mx-auto max-w-[820px] flex gap-4 overflow-x-auto px-gutter pb-2 snap-x snap-mandatory [scrollbar-width:none]">
          {articles.slice(0, 6).map((a) => (
            <li key={a.slug} className="w-[72%] shrink-0 snap-start sm:w-[44%]">
              <Link href={localizePath(`/journal/${a.slug}`, lang)} className="group grid gap-3">
                {a.cover && <Photo {...a.cover} ratio="aspect-portrait" sizes="(min-width: 561px) 360px, 72vw" />}
                <span className="font-display font-semibold text-h6 tracking-tight text-balance text-red group-hover:underline">{a.title}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mx-auto max-w-[820px] px-gutter mt-stack-md">
          <Link href={localizePath("/journal", lang)} className="text-caption font-semibold tracking-wide text-olive bg-underline pb-0.5">
            {g.city.more} →
          </Link>
        </div>
      </section>

      <section id={g.useful.id} className={section}>
        <Head s={g.useful} />
        <Items
          items={[
            { title: "Palazzo Gualbes", text: `${site.phone.label} · ${site.email}` },
            ...g.useful.items!,
          ]}
          todo={g.todoLabel}
        />
      </section>

      {/* saluto finale */}
      <section className="bg-olive text-ivory">
        <div className="mx-auto max-w-[820px] px-gutter py-section grid gap-stack-md">
          <h2 className="font-display font-semibold text-h5 tracking-tight text-balance">{g.goodbye.title}</h2>
          <p className="max-w-[34em]">{g.goodbye.text}</p>
          <div className="flex flex-wrap gap-2.5">
            <span className="flex h-btn items-center border border-dashed border-ivory/60 px-5 text-caption" title={g.goodbye.reviewTodo}>
              {g.goodbye.review} · {g.todoLabel}
            </span>
            {instagram && (
              <a href={instagram.href} target="_blank" rel="noopener noreferrer" className="flex h-btn items-center bg-ivory px-5 text-caption font-semibold uppercase tracking-wide text-olive">
                {g.goodbye.instagram}
              </a>
            )}
          </div>
          <p className="mt-stack-md text-micro text-ivory/70">
            Palazzo Gualbes · {site.street}, {site.city}
            {suites.filter((s) => s.cin).map((s) => <span key={s.slug} className="block">{s.title} · CIN {s.cin}</span>)}
          </p>
        </div>
      </section>
    </main>
  );
}
