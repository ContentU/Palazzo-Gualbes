import type { Metadata } from "next";
import PageTitle from "@/components/sections/PageTitle";
import Leaves from "@/components/sections/Leaves";
import RoomBlock from "@/components/sections/RoomBlock";
import { getRooms, seoMeta } from "@/lib/content";
import { langOf, requireEnglish } from "@/lib/lang";

export async function generateMetadata({ params }: PageProps<"/[lang]/camere">): Promise<Metadata> {
  const lang = await langOf(params);
  await requireEnglish(lang, "/camere");
  return seoMeta((await getRooms(lang)).seo, "Suite e appartamenti", "/camere", undefined, lang);
}

export default async function Camere({ params }: PageProps<"/[lang]/camere">) {
  const lang = await langOf(params);
  await requireEnglish(lang, "/camere");
  const page = await getRooms(lang);
  return (
    <>
      <PageTitle title={page.title} lead={page.lead} />
      <div className="pt-section">
        <Leaves {...page.intro} />
      </div>
      <section className="grid gap-[clamp(110px,11vw,160px)] pt-section pb-section">
        {page.rooms.map((r, i) => <RoomBlock key={r.title} room={r} reverse={i % 2 === 1} />)}
      </section>
    </>
  );
}
