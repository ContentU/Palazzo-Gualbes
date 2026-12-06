// Slug della Suite Deluxe: family-suite → suite-deluxe, nei documenti già pubblicati su Sanity.
// Uso (da nextjs-website, con le variabili di .env.local):
//   npx -y tsx --env-file=.env.local scripts/slug-suite-deluxe.mts           → solo anteprima, non scrive nulla
//   npx -y tsx --env-file=.env.local scripts/slug-suite-deluxe.mts --apply   → salva una copia in scripts/backup/ e applica
//
// Cambia: il campo slug della suite e ogni link interno "/camere/family-suite" (e "/en/camere/family-suite")
// dentro qualsiasi documento (Home, Camere, altre suite, ...). Non cambia i testi: elenca solo i punti in cui
// compare ancora "Family Suite", così li rivedi a mano. Bozze e documenti pubblicati sono trattati allo stesso modo.
// Va lanciato DOPO il deploy del branch che contiene il redirect /camere/family-suite → /camere/suite-deluxe.
import { mkdir, writeFile } from "node:fs/promises";
import { client } from "./sanity-utils";

const OLD = "family-suite";
const NEW = "suite-deluxe";
const apply = process.argv.includes("--apply");

type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
type Doc = { _id: string; _type: string; [k: string]: Json };

const changes: string[] = [];
const leftovers: string[] = [];

function walk(v: Json, path: string, docId: string, isSuiteSlug: boolean): Json {
  if (Array.isArray(v)) return v.map((x, i) => walk(x, `${path}[${i}]`, docId, false));
  if (v && typeof v === "object") {
    const out: { [k: string]: Json } = {};
    for (const [k, x] of Object.entries(v)) {
      // slug.current della suite
      const slugCurrent = k === "current" && path.endsWith(".slug") && x === OLD;
      out[k] = walk(x, `${path}.${k}`, docId, slugCurrent);
    }
    return out;
  }
  if (typeof v === "string") {
    if (isSuiteSlug) {
      changes.push(`${docId} ${path}: ${v} → ${NEW}`);
      return NEW;
    }
    const link = v.replace(new RegExp(`^((?:/en)?/camere/)${OLD}(?=$|[/?#])`), `$1${NEW}`);
    if (link !== v) {
      changes.push(`${docId} ${path}: ${v} → ${link}`);
      return link;
    }
    if (/family\s*suite/i.test(v)) leftovers.push(`${docId} ${path}: "${v.slice(0, 80)}"`);
  }
  return v;
}

const docs = await client.fetch<Doc[]>(`*[!(_type match "system.*") && !(_type match "sanity.*")]`);
const touched: { before: Doc; after: Doc }[] = [];
for (const doc of docs) {
  const before = changes.length;
  const after = walk(doc as Json, "", doc._id, false) as Doc;
  if (changes.length > before) touched.push({ before: doc, after });
}

console.log(`${docs.length} documenti letti, ${touched.length} da modificare, ${changes.length} modifiche:`);
for (const c of changes) console.log("  •", c);
if (leftovers.length) {
  console.log(`\nTesti che contengono ancora "Family Suite" (da rivedere a mano in Studio):`);
  for (const l of leftovers) console.log("  ?", l);
}

if (!apply) {
  console.log("\nAnteprima: non è stato scritto nulla. Per applicare: aggiungi --apply");
} else if (touched.length) {
  await mkdir("scripts/backup", { recursive: true });
  const file = `scripts/backup/prima-slug-suite-deluxe-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  await writeFile(file, JSON.stringify(touched.map((t) => t.before), null, 2));
  console.log(`\nCopia dei documenti originali: ${file}`);
  let tx = client.transaction();
  for (const t of touched) {
    // campi di sistema gestiti da Sanity: non si rimandano
    const { _rev, _createdAt, _updatedAt, ...doc } = t.after;
    void _rev; void _createdAt; void _updatedAt;
    tx = tx.createOrReplace(doc as never);
  }
  await tx.commit();
  console.log("Fatto. Pubblica/ricarica il sito: con il webhook attivo la cache si aggiorna da sola.");
}
