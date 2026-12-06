// Testi alternativi (alt) in inglese per le foto di Sanity: scrive il campo alt_en accanto ad alt.
// Uso (da nextjs-website, con le variabili di .env.local):
//   npx -y tsx --env-file=.env.local scripts/import-alt-en.mts            → solo anteprima, non scrive nulla
//   npx -y tsx --env-file=.env.local scripts/import-alt-en.mts --apply    → backup in scripts/backup/, poi scrive nei documenti pubblicati
//
// Traduce solo gli alt italiani elencati qui sotto (descrizioni reali delle foto). Le foto con alt "…foto demo" restano senza versione
// inglese di proposito: sono immagini segnaposto da sostituire con foto vere. Gli alt non elencati vengono segnalati.
// Se esiste una bozza dello stesso documento, la aggiorna uguale, per non sovrascrivere l'inglese alla prossima pubblicazione.
import { mkdir, writeFile } from "node:fs/promises";
import { client } from "./sanity-utils";

const apply = process.argv.includes("--apply");

const EN: Record<string, string> = {
  "Camera con letto bianco, armadio a vista e bagno dietro una vetrata": "Bedroom with a white bed, open wardrobe and a bathroom behind a glass wall",
  "Soggiorno a doppia altezza con divano e opere d'arte a parete": "Double-height living room with a sofa and artworks on the wall",
  "Letto matrimoniale con testata grigia e cuscino ricamato": "Double bed with a grey headboard and an embroidered cushion",
  "Zona pranzo con tavolo rotondo, sedie in legno e cucina scura": "Dining area with a round table, wooden chairs and a dark kitchen",
  "Armadio aperto e letto con comodino sospeso": "Open wardrobe and a bed with a floating bedside table",
  "Doccia rivestita in pietra chiara con rubinetteria a parete": "Shower clad in light stone with wall-mounted fittings",
  "Vista dal corridoio verso il soggiorno con divano e cuscini blu": "View from the hallway towards the living room with a sofa and blue cushions",
  "Bagno con lavabo in pietra e porta in vetro satinato": "Bathroom with a stone basin and a frosted glass door",
  "Divano chiaro con cuscini blu davanti a una parete con opere d'arte": "Light sofa with blue cushions in front of a wall with artworks",
  "camera matrimoniale": "Double bedroom",
  "dettaglio camera matrimoniale": "Double bedroom, detail",
  "fornelli": "Hob",
  "dettaglio cucina": "Kitchen, detail",
  "Tavolo rotondo in legno con sedie e televisore nella zona pranzo": "Round wooden table with chairs and a television in the dining area",
  "Zona giorno della Suite Deluxe con isola in marmo, tavolo da pranzo e divano": "Living area of the Suite Deluxe with a marble island, dining table and sofa",
  "Soggiorno con divano grigio, cucina in marmo verde e opera d'arte colorata": "Living room with a grey sofa, green marble kitchen and a colourful artwork",
  "Camera con letto bianco, testata rossa e guardaroba a vista": "Bedroom with a white bed, red headboard and open wardrobe",
  "Terrazza con divano, vasca idromassaggio e tenda da sole": "Terrace with a sofa, hot tub and sun awning",
  "Vasca idromassaggio illuminata con calici e frutta": "Illuminated hot tub with glasses and fruit",
  "Comodino con tazza e bicchiere accanto al letto, davanti alla pietra a vista": "Bedside table with a cup and glass next to the bed, in front of exposed stone",
  "Bagno in marmo nero con doccia in vetro": "Black marble bathroom with a glass shower",
  "Tavolino con caffè e sedia in metallo sulla terrazza": "Small table with coffee and a metal chair on the terrace",
  "Corridoio con soffitto in legno e opera d'arte verde": "Hallway with a wooden ceiling and a green artwork",
  "Terrazza privata con vasca idromassaggio in legno e luce turchese": "Private terrace with a wooden hot tub and turquoise light",
  "cucina": "Kitchen",
  "dettaglio forno": "Oven, detail",
  "dettaglio sedia": "Chair, detail",
  "dettaglio camera": "Bedroom, detail",
  "bagno": "Bathroom",
  "dettaglio bagno": "Bathroom, detail",
  "dettaglio doccia": "Shower, detail",
  "comparto vini": "Wine compartment",
  "Terrazza al tramonto con vasca idromassaggio in legno": "Terrace at sunset with a wooden hot tub",
  "Soggiorno della Suite con divano chiaro, pareti in pietra e cucina scura": "Living room of the Suite with a light sofa, stone walls and a dark kitchen",
  "Portone in legno chiaro e portale in pietra con timpano di Palazzo Gualbes, illuminati la sera": "Light wooden door and stone portal with a pediment at Palazzo Gualbes, lit in the evening",
  "Corte interna del Palazzo al crepuscolo, con ulivo, scala in ferro e arco in pietra": "Inner courtyard of the Palazzo at dusk, with an olive tree, iron staircase and stone arch",
  "Una mano regge due melograni davanti a un muro in pietra originale": "A hand holding two pomegranates in front of an original stone wall",
  "Facciata e corte interna del Palazzo con ulivi e scala in ferro, alla luce del giorno": "Façade and inner courtyard of the Palazzo with olive trees and an iron staircase, in daylight",
  "Dettaglio della pietra originale e dell'intonaco, con luce calda": "Detail of the original stone and plaster in warm light",
  "Facciata del Palazzo vista dalla corte, con un ulivo in primo piano": "Façade of the Palazzo seen from the courtyard, with an olive tree in the foreground",
  "Dettaglio della pietra originale illuminata a luce radente": "Detail of the original stone lit by raking light",
  "Tronco di un ulivo nella corte del Palazzo": "Trunk of an olive tree in the Palazzo courtyard",
  "Vano scale con una composizione di ritratti alle pareti e balaustra in vetro": "Stairwell with a composition of portraits on the walls and a glass balustrade",
  "Tavolino con calici, bottiglia e lampada accanto a un vaso in terracotta": "Small table with glasses, a bottle and a lamp next to a terracotta vase",
  "Corte del Palazzo illuminata la sera, con ulivo secolare e arco in pietra": "Palazzo courtyard lit in the evening, with a centuries-old olive tree and stone arch",
  "Camera con letto bianco, cuscini ricamati e parete in pietra originale": "Bedroom with a white bed, embroidered cushions and an original stone wall",
  "Zona living con soffitto luminoso, appendiabiti di design e parete in pietra": "Living area with a luminous ceiling, a designer coat rack and a stone wall",
  "Divano con cuscini colorati e tavolino con caffè davanti alla pietra a vista": "Sofa with colourful cushions and a small table with coffee in front of exposed stone",
  "Dettaglio di un mobile in legno con piano in marmo scuro": "Detail of a wooden cabinet with a dark marble top",
  "Una mano posa una tazza di caffè su un tavolino accanto al divano": "A hand placing a cup of coffee on a small table next to the sofa",
  "Soggiorno con cucina in marmo verde, divano grigio e cuscini senape": "Living room with a green marble kitchen, grey sofa and mustard cushions",
  "Soggiorno con cucina in marmo verde, divano grigio e opera azzurra": "Living room with a green marble kitchen, grey sofa and a blue artwork",
  "Soggiorno con tavolo da pranzo in legno e finestra con tenda a pacchetto": "Living room with a wooden dining table and a window with a roman blind",
  "Soggiorno con divano, parete in pietra e composizione artistica": "Living room with a sofa, stone wall and an art composition",
  "Camera con letto, tenda e parete in pietra originale": "Bedroom with a bed, curtain and an original stone wall",
  "Soggiorno con soffitto a falde luminose, cucina in marmo verde e opera azzurra": "Living room with a pitched luminous ceiling, green marble kitchen and a blue artwork",
  "Dettaglio dell'incontro tra intonaco liscio e pietra originale": "Detail of smooth plaster meeting original stone",
  "Flaconi di balsamo e bagnoschiuma Moro appesi alla parete della doccia": "Moro conditioner and shower gel bottles hanging on the shower wall",
  "Camera con letto matrimoniale, testata grigia e cuscino ricamato": "Bedroom with a double bed, grey headboard and an embroidered cushion",
  "Kit di cortesia Moro con pantofole, accappatoio e prodotti per il bagno": "Moro welcome kit with slippers, bathrobe and bathroom products",
  "Tavolo da pranzo con frutta e melograni davanti al muro in pietra": "Dining table with fruit and pomegranates in front of the stone wall",
  "Angolo caffè con bollitore, tazze e macchina per il caffè": "Coffee corner with a kettle, cups and a coffee machine",
  "Lavatrice e asciugatrice in un armadio a scomparsa": "Washing machine and tumble dryer in a concealed cupboard",
};

type Json = unknown;
type Doc = { _id: string; _type: string; [k: string]: Json };

const sets = new Map<string, Record<string, string>>(); // id → { "percorso.alt_en": testo }
const missing = new Map<string, string[]>(); // alt italiano non tradotto → dove
let demo = 0;
let already = 0;

function walk(v: Json, path: string, id: string) {
  if (Array.isArray(v)) return v.forEach((x, i) => walk(x, `${path}[${i}]`, id));
  if (!v || typeof v !== "object") return;
  const o = v as Record<string, Json>;
  if (typeof o.alt === "string" && o.asset) {
    const at = path ? `${path}.alt_en` : "alt_en";
    if (/demo/i.test(o.alt)) demo++;
    else if (typeof o.alt_en === "string" && o.alt_en.trim()) already++;
    else if (EN[o.alt]) sets.set(id, { ...(sets.get(id) ?? {}), [at]: EN[o.alt] });
    else missing.set(o.alt, [...(missing.get(o.alt) ?? []), `${id} ${path}`]);
  }
  for (const [k, x] of Object.entries(o)) if (k !== "asset") walk(x, path ? `${path}.${k}` : k, id);
}

const docs = await client.fetch<Doc[]>(`*[!(_type match "system.*") && !(_type match "sanity.*") && !(_id in path("drafts.**"))]`);
for (const d of docs) walk(d, "", d._id);

const n = [...sets.values()].reduce((a, s) => a + Object.keys(s).length, 0);
console.log(`${docs.length} documenti letti: ${n} alt in inglese da scrivere in ${sets.size} documenti.`);
console.log(`  già presenti: ${already} · foto segnaposto "demo" (saltate): ${demo} · alt senza traduzione: ${missing.size}`);
for (const [alt, where] of missing) console.log(`  ! senza traduzione: "${alt}" (${where[0]}${where.length > 1 ? ` e altri ${where.length - 1}` : ""})`);

if (!apply) {
  console.log("\nAnteprima: non ho scritto nulla. Rilancia con --apply per applicare.");
  process.exit(0);
}

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
await mkdir("scripts/backup", { recursive: true });
const ids = [...sets.keys()];
const before = await client.fetch<Doc[]>(`*[_id in $a || _id in $b]`, { a: ids, b: ids.map((i) => `drafts.${i}`) });
await writeFile(`scripts/backup/import-alt-en-${stamp}.json`, JSON.stringify(before, null, 2));
console.log(`\nBackup salvato in scripts/backup/import-alt-en-${stamp}.json`);

for (const [id, set] of sets) {
  await client.patch(id).set(set).commit();
  if (await client.getDocument(`drafts.${id}`)) await client.patch(`drafts.${id}`).set(set).commit();
  console.log(`  ✓ ${id} (${Object.keys(set).length} alt)`);
}
console.log("\nFatto. Aggiorna la cache (webhook o Clear cache and deploy) per vederli online.");
