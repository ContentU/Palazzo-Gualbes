// Importa i testi inglesi (docs drive seo:geo / "Website Copy EN — Translation V1") nei campi *_en di Sanity.
// Uso (da nextjs-website, con le variabili di .env.local):
//   npx -y tsx --env-file=.env.local scripts/import-en.mts              → solo anteprima, non scrive nulla
//   npx -y tsx --env-file=.env.local scripts/import-en.mts --apply      → backup in scripts/backup/, poi scrive BOZZE (drafts.*)
//   npx -y tsx --env-file=.env.local scripts/import-en.mts --apply --publish
//                                                                        → backup, poi scrive direttamente nei documenti PUBBLICATI
//
// Con le bozze: nello Studio rivedi e premi "Publish" su ogni documento; la pagina /en/... compare dopo la pubblicazione.
// Con --publish: i testi inglesi sono subito pubblici (e se esiste una bozza dello stesso documento, la aggiorna uguale).
// Scrive solo campi *_en: i testi italiani non vengono toccati. Rilanciabile: sovrascrive solo gli stessi campi *_en.
// Non importati (non sono nel documento): testi alternativi delle immagini (alt), articoli del Journal, Appartamento 14 e quarto appartamento.
import { mkdir, writeFile } from "node:fs/promises";
import { client } from "./sanity-utils";

const apply = process.argv.includes("--apply");
const publish = process.argv.includes("--publish");

const P = (...paras: string[]) => paras.join("\n\n");

// documento → { percorso del campo italiano (il campo scritto è "<campo>_en") : testo inglese }
// Un valore array è per i campi che in italiano sono array di stringhe (titoli su più righe, elenchi).
const COPY: Record<string, Record<string, string | string[]>> = {
  homePage: {
    "hero.title": ["Your home", "in the heart", "of Palermo."],
    "hero.text": "Four design-led apartments in a historic palazzo, with handcrafted details, contemporary comfort and the pleasure of experiencing the city.",
    "hero.cta": "Book",
    "hero.ctaUnderline": "your stay",
    "mainText.title": "A story to live in",
    "mainText.text": P(
      "In Palermo's historic centre, Palazzo Gualbes brings the character of an old residence together with a contemporary approach to hospitality.",
      "Four thoughtfully designed apartments, where natural materials, bespoke furniture and handcrafted details create welcoming spaces to enjoy with the freedom and comfort of a home.",
    ),
    "mainText.link.label": "Discover the Palazzo",
    "suites.coverTitle": ["Four ways", "to feel", "at home"],
    "suites.asideText": "Each apartment has its own identity. Distinctive spaces, materials and custom-made details create settings for couples, families and friends staying in Palermo.",
    "suites.cta.label": "Explore the apartments",
    "suites.suites[0].title": "Suite",
    "suites.suites[0].text": "52 m², a living area and a balcony overlooking Discesa Santamarina. A welcoming space with an equipped kitchen and bespoke furnishings, for up to three guests.",
    "suites.suites[0].linkLabel": "Explore the Suite",
    "suites.suites[1].title": "Suite Deluxe",
    "suites.suites[1].text": "Two double bedrooms, generous shared spaces and a 25 m² private terrace overlooking the dome of Teatro Massimo. Sleeps up to five guests.",
    "suites.suites[1].linkLabel": "Explore the Suite Deluxe",
    "services.title": "Thoughtful details that make you feel at home",
    "services.text": P(
      "From the amenities inside each apartment to support throughout your stay, Palazzo Gualbes offers comforts and services designed to make your time in Palermo easy and enjoyable.",
      "A thoughtful welcome that leaves you free to plan each day at your own pace.",
    ),
    "services.link.label": "Discover our services",
    "experience.marquee": "Palermo, just outside your door.",
    "experience.text": P(
      "From historic streets to traditional food, Palermo has countless ways to surprise you.",
      "At Palazzo Gualbes, you are close to the city's main landmarks and Via Maqueda, among its streets, flavours and everyday life. Explore independently or discover guided visits, tastings and experiences at sea.",
    ),
    "experience.link.label": "Explore experiences",
    "news.title": "Stories and places to discover",
    "news.lead": "A space dedicated to Palermo, its history and the many ways to experience the city through culture, traditions and local discoveries.",
    "news.link.label": "Read the Journal",
    "recommended.title": "Recommended by",
    "seo.title": "Palazzo Gualbes | Design Apartments in Palermo",
    "seo.description": "Discover Palazzo Gualbes: design-led apartments in a historic building in central Palermo, with handcrafted details and thoughtful hospitality.",
  },

  aboutPage: {
    "hero.title": "Palazzo Gualbes. A story to live in.",
    "hero.text": "In Palermo's historic centre, an ancient residence is home to thoughtfully designed apartments, where natural materials, handcrafted details and contemporary comfort come together.",
    "text.title": "A home in the heart of the city",
    "text.text": P(
      "Palazzo Gualbes was born from the wish to offer a different way of staying in Palermo: to feel part of the city while enjoying the pleasure and peace of being at home.",
      "Set within a historic building on Via del Celso, the independent apartments bring this idea to life through carefully considered spaces, bespoke furnishings and thoughtful details throughout your stay.",
      "A place from which to set off and discover Palermo, and where you can return to a warm, welcoming atmosphere.",
    ),
    "text.link.label": "Explore the apartments",
    "leaves.title": "The character of history, the care of today",
    "leaves.text": P(
      "Palazzo Gualbes retains a connection with its past through architectural features that tell the story of the building, including original tuff-stone details.",
      "The restoration and structural consolidation of this protected historic property have given it a new purpose as a place to stay.",
      "Inside the apartments, wood, marble and bespoke handcrafted solutions reflect close attention to materials and to the quality of each space.",
      "Every detail helps shape rooms with a character of their own, where design and practicality sit naturally side by side.",
    ),
    "leaves.link.label": "Discover the history of the Palazzo",
    "welcome.title": "The pleasure of feeling welcome",
    "welcome.text": P(
      "At Palazzo Gualbes, hospitality begins with a simple idea: giving guests the freedom to experience Palermo at their own pace, with the comforts and thoughtful touches of a home.",
      "Its historic-centre location puts monuments, independent shops and traditional food spots within walking distance. Inside, the apartments offer peaceful, private spaces to return to after a day out in the city.",
      "The right balance of discovery, independence and a personal welcome.",
    ),
    "info.title": "Shall we plan your stay?",
    "info.text": "Need information about the apartments or help arranging your arrival in Palermo? We are here to help.",
    "info.link.label": "Contact us",
    "seo.title": "The Palazzo | History & Design in Palermo",
    "seo.description": "Explore the history, natural materials and bespoke design behind Palazzo Gualbes in Palermo's historic centre.",
  },

  roomsPage: {
    "title": "Suites and apartments in Palermo",
    "lead": "Four independent apartments in a historic palazzo, designed to offer carefully considered spaces, comfort and freedom in the heart of the city.",
    "intro.title": "The right space for your stay",
    "intro.text": P(
      "Every apartment at Palazzo Gualbes has a character of its own, shaped by the choice of materials, furnishings and handcrafted solutions.",
      "Spaces designed for couples, families and small groups, with the comfort of independent accommodation and an ideal base for exploring Palermo's historic centre.",
    ),
    "rooms[0].title": "Suite",
    "rooms[0].specs": [
      "52 m², a living area and a balcony overlooking Discesa Santamarina.",
      "A welcoming space with an equipped kitchen and bespoke furnishings, for up to three guests.",
    ],
    "rooms[0].cta.label": "Explore the apartment",
    "rooms[1].title": "Suite Deluxe",
    "rooms[1].specs": [
      "Two double bedrooms, generous shared spaces and a 25 m² private terrace overlooking the dome of Teatro Massimo.",
      "Up to five guests.",
    ],
    "rooms[1].cta.label": "Explore the apartment",
    "seo.title": "Suites & Apartments in Palermo | Palazzo Gualbes",
    "seo.description": "Discover independent apartments in central Palermo, with thoughtfully furnished rooms and the freedom of a home.",
  },

  "4q566TqhsHWlxVyPom6Gpo": {
    "title": "Suite",
    "text": "A thoughtfully furnished apartment with a living area and a balcony overlooking Palermo's historic centre.",
    "specs": "52 m² · up to 3 guests · 1 bedroom · 2 bathrooms · second floor",
    "intro.title": "Your own comfortable space",
    "intro.text": P(
      "The Suite is designed for guests who want to experience Palermo with the independence and convenience of a home.",
      "Its 52 m² include a double bedroom, a living area with sofa bed and an equipped kitchen. Bespoke furnishings and handcrafted details, including the kitchen cabinetry, give the interiors their distinctive character.",
      "The balcony overlooks Discesa Santamarina, keeping you connected to the life of the historic centre.",
      "Two bathrooms, both with showers, and a laundry area complete the apartment's facilities.",
    ),
    "stay.features[0].label": "Apartment features",
    "stay.features[0].text": "Independent living spaces and practical amenities for a comfortable stay.",
    "stay.features[0].items": [
      "Kitchen with induction hob, microwave, refrigerator and tableware",
      "Washing machine, tumble dryer and laundry area",
      "Living area with sofa bed",
      "Wi-Fi, air conditioning, TV and safe",
    ],
    "stay.features[1].label": "In-room comfort",
    "stay.features[1].text": "Bespoke materials and furnishings, together with thoughtful touches for your stay.",
    "stay.features[1].items": [
      "Bedroom with double bed",
      "Two bathrooms, both with showers",
      "Moro bathroom products, linens and slippers",
      "Coffee maker, kettle, welcome water and breakfast kit",
    ],
    "stay.features[2].label": "Palazzo Gualbes services",
    "stay.features[2].items": [
      "Guest welcome and assistance",
      "Luggage storage",
      "Housekeeping during your stay",
      "Transfers and partnered parking on request",
    ],
    "others.coverTitle": ["Discover our", "other", "apartments"],
    "others.asideText": "Every apartment at Palazzo Gualbes offers different spaces and features. Find the option that best suits your stay.",
    "others.asideLink.label": "Explore the apartments",
    "others.cta.label": "Check availability",
    "others.suites[0].title": "Suite Deluxe",
    "others.suites[0].text": "Two double bedrooms, generous shared spaces and a 25 m² private terrace overlooking the dome of Teatro Massimo. Sleeps up to five guests.",
    "others.suites[0].linkLabel": "Explore the Suite Deluxe",
    "seo.title": "Suite for 3 Guests in Palermo | Palazzo Gualbes",
    "seo.description": "Explore a 52 m² suite for up to three guests in Palermo, with living area, equipped kitchen, two bathrooms and balcony.",
  },

  "8bjEr1uZJYOAbqQdHiNlXw": {
    "title": "Suite Deluxe",
    "text": "Two double bedrooms, shared living spaces and a private terrace with views of the dome of Teatro Massimo.",
    "specs": "88 m² indoors + 25 m² terrace · up to 5 guests · 2 bedrooms · 3 bathrooms · second floor",
    "intro.title": "More space to share",
    "intro.text": P(
      "The Suite Deluxe is designed for families and small groups who want to spend time together in Palermo without giving up their personal space.",
      "The apartment has two double bedrooms, one with a king-size bed and one with a queen-size bed, a living area with sofa bed and an equipped kitchen.",
      "Its 25 m² private terrace overlooks the Palazzo's entrance courtyard and offers views of Teatro Massimo's dome. Other windows face Discesa Santamarina.",
      "A welcoming place to enjoy the comforts of home, with indoor and outdoor spaces to make your own.",
    ),
    "stay.features[0].label": "Apartment features",
    "stay.features[0].text": "Practical spaces and amenities for independence and comfort.",
    "stay.features[0].items": [
      "Two double bedrooms with king-size and queen-size beds",
      "Living area with sofa bed",
      "Equipped kitchen with induction hob, microwave and refrigerator",
      "Wi-Fi, air conditioning, TV and safe",
    ],
    "stay.features[1].label": "In-room comfort",
    "stay.features[1].text": "Spaces for relaxation and thoughtful touches throughout your stay.",
    "stay.features[1].items": [
      "Three bathrooms, including two with showers",
      "Private 25 m² terrace",
      "Moro bathroom products, linens and slippers",
      "Welcome water, coffee, tea, welcome kit and breakfast kit",
    ],
    "stay.features[2].label": "Palazzo Gualbes services",
    "stay.features[2].items": [
      "Guest assistance",
      "Luggage storage",
      "Housekeeping during your stay",
      "Transfers and partnered parking on request",
    ],
    "others.coverTitle": ["Discover our", "other", "apartments"],
    "others.asideText": "Each apartment offers different features to suit your way of travelling.",
    "others.asideLink.label": "Explore the apartments",
    "others.cta.label": "Check availability",
    "others.suites[0].title": "Suite",
    "others.suites[0].text": "52 m², a living area and a balcony overlooking Discesa Santamarina. A welcoming space with an equipped kitchen and bespoke furnishings, for up to three guests.",
    "others.suites[0].linkLabel": "Explore the Suite",
    "seo.title": "Suite Deluxe with Private Terrace | Palermo",
    "seo.description": "Discover an 88 m² suite for up to five guests in Palermo, with two double bedrooms and a private 25 m² terrace.",
  },

  servicesPage: {
    "hero.title": "The pleasure of feeling welcome",
    "hero.text": "Comforts, thoughtful touches and services designed to let you experience Palermo with the freedom of a home and the reassurance of support throughout your stay.",
    "text.title": "The comfort of feeling at home",
    "text.text": "Every apartment at Palazzo Gualbes is designed to offer independence and convenience, with everyday amenities and thoughtful touches on arrival. Wi-Fi, air conditioning, TV and a safe are complemented by linens, Moro bathroom products, slippers, water, coffee, tea, a welcome kit and a breakfast kit.",
    "text.link.label": "Explore the apartments",
    "leaves.title": "A thoughtful welcome, at your own pace",
    "leaves.text": "The independence of an apartment comes with the support of Palazzo Gualbes. During your stay, you can count on guest assistance, luggage storage and housekeeping. Transfers, partnered parking and linen changes can be arranged on request, subject to the property's terms.",
    "info.title": "Need information about our services?",
    "info.text": "Contact us to find out more about assistance, transfers or partnered parking before your arrival.",
    "info.link.label": "Contact us",
    "seo.title": "Guest Services | Palazzo Gualbes",
    "seo.description": "Discover guest assistance, luggage storage, apartment comforts, transfers and partnered parking at Palazzo Gualbes.",
  },

  experiencePage: {
    "hero.title": "Palermo, yours to explore",
    "hero.text": "History, local flavours and experiences at sea. From Palazzo Gualbes, you can discover the city through your own interests and enjoy the freedom to choose a different itinerary each day.",
    "text.title": "Palermo, just outside your door",
    "text.text": "Palazzo Gualbes is close to the main landmarks of Palermo's historic centre and to Via Maqueda, one of the city's best-known streets for food and local life. Set off on foot and follow the streets, places and traditions that make Palermo unique.",
    "text.link.label": "Contact us",
    "leaves.title": "Discover the city your way",
    "leaves.text": "A guided visit, a tasting in a local shop or a day at sea: the experiences suggested by Palazzo Gualbes let you see Palermo from different perspectives. Combine time exploring the historic centre with activities connected to the surrounding area and coast, at a pace that suits you.",
    "activities.coverTitle": ["Choose", "your", "experience"],
    "activities.asideText": "Some activities to consider during your stay in Palermo.",
    "activities.cta.label": "Ask for information",
    "activities.suites[0].title": "Guided tours",
    "activities.suites[0].text": "Discover the city's history, monuments and architecture through guided routes.",
    "activities.suites[1].title": "Tastings in local shops",
    "activities.suites[1].text": "Get closer to the products and food traditions of the area.",
    "activities.suites[2].title": "Private boat tours",
    "activities.suites[2].text": "Discover the Palermo coastline on a private boat excursion.",
    "activities.suites[3].title": "Parasailing",
    "activities.suites[3].text": "An option for anyone looking for a more dynamic experience at sea.",
    "info.title": "Would you like to know more?",
    "info.text": "Contact us for information about the suggested activities and help planning your stay.",
    "info.link.label": "Contact us",
    "seo.title": "Experiences in Palermo | Palazzo Gualbes",
    "seo.description": "Explore Palermo through guided tours, local tastings, private boat tours and experiences at sea.",
  },

  contactPage: {
    "title": "Contact us",
    "lead": "Need information about our apartments, services or arranging your stay? We are here to help.",
    "formTitle": "Make an enquiry",
    "formText": "Complete the form to ask about the apartments, availability or services at Palazzo Gualbes.",
    "arrive.title": "In the heart of the historic centre",
    "arrive.text": "Palazzo Gualbes is located on Via del Celso in Palermo's historic centre, near the city's principal landmarks and Via Maqueda.",
    "arrive.link.label": "Contact us before your arrival",
    "arrive.note.title": "Accessibility",
    "arrive.note.text": "The building does not have a lift and includes flights of stairs. The apartments are not accessible to guests with reduced mobility. This must also be clearly communicated during booking.",
    "faq[0].title": "From the airport",
    "faq[0].text": "An airport transfer service is available on request. Please contact the property before arriving for details and arrangements.",
    "faq[1].title": "From the train station",
    "faq[1].text": "Contact us for information about arranging a transfer from the station.",
    "faq[2].title": "By car",
    "faq[2].text": "Car access to the historic centre may be restricted by the ZTL (limited-traffic zone). Palazzo Gualbes has an arrangement with a parking provider and can offer advice before your arrival.",
    "info[0].title": "Address",
    "info[0].lines": ["Palazzo Gualbes", "Via del Celso 31, Palermo"],
    "info[1].title": "Phone and WhatsApp",
    "info[1].lines": ["+39 393 476 7937"],
    "info[2].title": "Email",
    "info[2].lines": ["info@palazzogualbes.it"],
    "info[3].title": "Guest assistance",
    "info[3].lines": ["7:00 am – 10:00 pm"],
    "info[4].title": "Check-in and check-out",
    "info[4].lines": ["Check-in: from 2:00 pm", "Check-out: by 11:00 am"],
    "seo.title": "Contact Palazzo Gualbes | Palermo",
    "seo.description": "Contact Palazzo Gualbes for apartment information, guest services and help planning your stay in central Palermo.",
  },

  journalPage: {
    "title": "Journal",
    "lead": "Stories, places and perspectives to help you discover Palermo and the world of Palazzo Gualbes.",
    "seo.title": "Palermo Journal | Palazzo Gualbes",
    "seo.description": "Stories, places and traditions from Palermo, shared in the Palazzo Gualbes Journal.",
  },

  storyPage: {
    "hero.title": "Palazzo Gualbes. A story spanning centuries.",
    "hero.text": "From its medieval origins to the transformations that have shaped its architecture, Palazzo Gualbes preserves a part of Palermo's history. A residence that has changed over time in form and purpose, while retaining traces of its past.",
    "origins.title": "A residence in medieval Palermo",
    "origins.text": P(
      "The history of Palazzo Gualbes dates back to the fourteenth century, when the building was established along the ancient route of the Shera de Cancellarii, in the area of the Punic Neapolis, near the old city walls.",
      "The Palazzo takes its name from the Gualbes family, a family of Spanish origin also known as Ingalbes or Galbes, with ties to the political and economic life of Palermo at the time.",
      "It stood in a particularly significant part of the medieval city, near the former course of the Papireto stream.",
      "Its architecture reflected the character of patrician residences of the period, with elegant marble mullioned windows and a façade that would change substantially over the following centuries.",
    ),
    "transformations.title": "Traces of different eras",
    "transformations.text": P(
      "Like many historic buildings in Palermo, Palazzo Gualbes has undergone centuries of change.",
      "In the late sixteenth century, its original medieval windows were altered with Renaissance-style frames, changing the appearance of the façade.",
      "Over time, new constructions were built against the older structures, while the interiors were adapted to different needs.",
      "At the beginning of the eighteenth century, the Palazzo passed to the Princes of San Lorenzo, marking another chapter in its long history.",
      "One particularly important reminder of its medieval period is a decorated mullioned window, known through historic drawings and surveys.",
    ),
    "printing.title": "When the Palazzo became a printing house",
    "printing.text": P(
      "During the nineteenth century, Palazzo Gualbes found a new purpose and became part of Palermo's printing history.",
      "From 1848 it housed the Stamperia della Riforma, later known as the Tipografia Benedetto Lima Lao.",
      "Around 1860, the Palazzo and its printing business passed to Francesco Lao, a figure associated with publishing and printing in the city.",
      "One unusual trace of this chapter is the former sign reading Stabilimento Tipografico, documented on the main façade at the corner with Discesa Santamarina.",
      "The conversion into a printing works involved considerable changes to the spaces, including the subdivision of the piano nobile.",
      "It marked a new chapter for a building that had once been a patrician residence and had now also become a place of work and cultural activity.",
    ),
    "recovery.intro.title": "Preserving memory, restoring value",
    "recovery.intro.text": P(
      "During the twentieth century, successive alterations and changing uses had gradually modified the Palazzo's original layout.",
      "In the late 2000s, an architectural restoration project began, documented in 2009 and 2010 as part of the wider regeneration of Palermo's historic centre.",
      "Restoring a building with so many layers of history is complex: traces of the past must be protected while making room for the needs of the present.",
      "Palazzo Gualbes is a protected historic property. Structural consolidation and restoration work have helped the building enter a new chapter while respecting its architectural character.",
      "Today, that journey continues through its new role in hospitality, bringing the Palazzo's spaces back into everyday use.",
    ),
    "info.title": "A story that continues",
    "info.text": P(
      "The story of Palazzo Gualbes does not belong to the past alone.",
      "It lives on in the architectural elements that have been preserved, the traces of its transformations and the rooms that today welcome a new approach to hospitality.",
      "A place where the character of a historic residence meets contemporary design, while keeping its connection with Palermo alive.",
    ),
    "info.link.label": "Discover Palazzo Gualbes",
    "seo.title": "The History of Palazzo Gualbes | Palermo",
    "seo.description": "Discover the story of Palazzo Gualbes, from medieval Palermo to its printing-house years and architectural restoration.",
  },

  siteSettings: {
    "menu[0].label": "The Palazzo",
    "menu[1].label": "Suites & Apartments",
    "menu[2].label": "Services",
    "menu[3].label": "Experiences",
    "menu[4].label": "Journal",
    "menu[5].label": "Contact",
    "footerLinks[0].label": "The Palazzo",
    "footerLinks[1].label": "Our History",
    "footerLinks[2].label": "Journal",
    "footerLinks[3].label": "Contact",
    "legalLinks[0].label": "Privacy Policy",
    "legalLinks[1].label": "Cookie Policy",
    "copyright": "© 2026 Palazzo Gualbes. All rights reserved.",
  },
};

type Json = unknown;
type Doc = { _id: string; _type: string; [k: string]: Json };

// legge il valore italiano al percorso "a.b[0].c" (undefined se non esiste)
function readPath(doc: Json, path: string): Json {
  let cur: Json = doc;
  for (const part of path.match(/[^.[\]]+|\[\d+\]/g) ?? []) {
    if (cur == null) return undefined;
    cur = part.startsWith("[") ? (cur as Json[])[Number(part.slice(1, -1))] : (cur as Record<string, Json>)[part];
  }
  return cur;
}
// "a.b[0].c" → "a.b[0].c_en"
const twin = (path: string) => `${path}_en`;

const problems: string[] = [];
const toWrite: { id: string; set: Record<string, string | string[]> }[] = [];
let fields = 0;

for (const [id, map] of Object.entries(COPY)) {
  const doc = await client.getDocument<Doc>(id);
  if (!doc) {
    problems.push(`${id}: documento non trovato su Sanity`);
    continue;
  }
  const set: Record<string, string | string[]> = {};
  for (const [path, en] of Object.entries(map)) {
    const it = readPath(doc, path);
    if (it === undefined || it === null) {
      problems.push(`${id} ${path}: il campo italiano non esiste (saltato)`);
      continue;
    }
    if (Array.isArray(en) !== Array.isArray(it)) {
      problems.push(`${id} ${path}: in Sanity è ${Array.isArray(it) ? "un elenco" : "un testo"}, nel documento EN no (saltato)`);
      continue;
    }
    if (Array.isArray(en) && Array.isArray(it) && en.length !== it.length)
      problems.push(`${id} ${path}: ${it.length} righe in italiano, ${en.length} in inglese (scritto comunque)`);
    set[twin(path)] = en;
  }
  fields += Object.keys(set).length;
  toWrite.push({ id, set });
}

console.log(`${toWrite.length} documenti, ${fields} campi inglesi da scrivere (${publish ? "pubblicati" : "bozze"}).`);
for (const { id, set } of toWrite) console.log(`  • ${id}: ${Object.keys(set).length} campi`);
if (problems.length) {
  console.log(`\nDa controllare (${problems.length}):`);
  for (const p of problems) console.log("  !", p);
}

if (!apply) {
  console.log("\nAnteprima: non ho scritto nulla. Rilancia con --apply per applicare (e --publish per scrivere nei documenti pubblicati).");
  process.exit(0);
}

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const dir = "scripts/backup";
await mkdir(dir, { recursive: true });
const before = await client.fetch<Doc[]>(`*[_id in $ids || _id in $drafts]`, {
  ids: toWrite.map((w) => w.id),
  drafts: toWrite.map((w) => `drafts.${w.id}`),
});
await writeFile(`${dir}/import-en-${stamp}.json`, JSON.stringify(before, null, 2));
console.log(`\nBackup salvato in ${dir}/import-en-${stamp}.json`);

for (const { id, set } of toWrite) {
  if (!Object.keys(set).length) continue;
  const draftId = `drafts.${id}`;
  if (publish) {
    await client.patch(id).set(set).commit();
    // se c'è una bozza, la tengo allineata per non sovrascrivere l'inglese con una bozza vecchia alla prossima pubblicazione
    if (await client.getDocument(draftId)) await client.patch(draftId).set(set).commit();
    console.log(`  ✓ ${id} (pubblicato)`);
  } else {
    const base = (await client.getDocument<Doc>(draftId)) ?? (await client.getDocument<Doc>(id));
    if (!base) continue;
    const { _rev, _createdAt, _updatedAt, ...rest } = base;
    void _rev; void _createdAt; void _updatedAt;
    await client.createIfNotExists({ ...rest, _id: draftId } as Doc);
    await client.patch(draftId).set(set).commit();
    console.log(`  ✓ ${draftId} (bozza)`);
  }
}
console.log(publish ? "\nFatto. Aggiorna la cache (webhook o Clear cache and deploy) per vedere /en online." : "\nFatto. Apri lo Studio, rivedi le bozze e premi Publish su ciascun documento.");
