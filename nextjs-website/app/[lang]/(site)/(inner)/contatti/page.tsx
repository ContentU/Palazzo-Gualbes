import GoogleMap from "@/components/sections/GoogleMap";
import type { Metadata } from "next";
import PageTitle from "@/components/sections/PageTitle";
import ContactForm from "@/components/sections/ContactForm";
import Arrive from "@/components/sections/Arrive";
import { getContact, getSite, getSuites, seoMeta } from "@/lib/content";
import { langOf, requireEnglish } from "@/lib/lang";

export async function generateMetadata({ params }: PageProps<"/[lang]/contatti">): Promise<Metadata> {
  const lang = await langOf(params);
  await requireEnglish(lang, "/contatti");
  return seoMeta((await getContact(lang)).seo, "Contatti", "/contatti", undefined, lang);
}

export default async function Contatti({ params }: PageProps<"/[lang]/contatti">) {
  const lang = await langOf(params);
  await requireEnglish(lang, "/contatti");
  const [page, suites, site] = await Promise.all([getContact(lang), getSuites(lang), getSite(lang)]);
  return (
    <>
      <PageTitle title={page.title} lead={page.lead} />
      <ContactForm info={page.info} formTitle={page.formTitle} formText={page.formText} apartments={suites.map((s) => s.title)} />
      <GoogleMap title="Palazzo Gualbes" street={site.street} city={site.city} />
      <Arrive arrive={page.arrive} faq={page.faq} />
    </>
  );
}
