import type { SchemaTypeDefinition } from "sanity";

// Testi inglesi accanto agli italiani, nello stesso documento.
// Ogni campo di testo (string, text, elenco di righe) riceve un gemello "<nome>_en" subito dopo l'originale:
// title → title_en, seo.description → seo.description_en, foto.alt → foto.alt_en, ecc.
// Il sito (lib/content.ts) usa il campo _en nelle pagine /en e, se è vuoto, torna all'italiano.
// Una pagina /en esiste solo quando il suo titolo SEO inglese (seo.title_en) è compilato (vedi isEnglishReady).
// Gli slug restano uguali nelle due lingue; link e date non si traducono.

type Def = Record<string, unknown> & { name?: string; type?: string; title?: string; fields?: Def[]; of?: Def[] };

// campi che non hanno una versione inglese
const SKIP = new Set(["slug", "href", "ctaHref", "bookHref", "email", "num", "date", "readingTime", "logos", "reportScript"]);

const startCase = (n: string) => n.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
const label = (f: Def) => `${(f.title as string | undefined) ?? startCase(f.name!)} (EN)`;

const isTextual = (f: Def) => f.type === "string" || f.type === "text";
const isLines = (f: Def) => f.type === "array" && f.of?.length === 1 && f.of[0].type === "string";

/** gemello inglese di un campo di testo: stesso tipo, senza validazioni né opzioni dell'originale */
function twin(f: Def): Def {
  const t: Def = { name: `${f.name}_en`, type: f.type, title: label(f) };
  if (f.rows) t.rows = f.rows;
  if (f.of) t.of = f.of;
  return t;
}

function fieldsEn(fields: Def[], isArticleBody = false): Def[] {
  return fields.flatMap((f): Def[] => {
    if (!f.name || f.name.endsWith("_en") || SKIP.has(f.name)) return [f];
    // corpo degli articoli (testo con blocchi): copia identica, senza gemelli al suo interno
    if (f.name === "body" && isArticleBody) return [f, { ...f, name: "body_en", title: label(f) }];
    if (isTextual(f) || isLines(f)) return [f, twin(f)];
    // oggetto con campi propri (seo, hero, intro, ...)
    if (f.type === "object" && f.fields) return [{ ...f, fields: fieldsEn(f.fields) }];
    // elenco di oggetti con campi propri (suites, rooms, faq, features, ...)
    if (f.type === "array" && f.of?.some((m) => m.fields)) {
      return [{ ...f, of: f.of.map((m) => (m.fields ? { ...m, fields: fieldsEn(m.fields) } : m)) }];
    }
    return [f];
  });
}

/** aggiunge i campi inglesi a documenti e tipi di oggetto (foto, link, slider, info) */
export function withEnglish(types: SchemaTypeDefinition[]): SchemaTypeDefinition[] {
  return types.map((t) => {
    const d = t as unknown as Def;
    if (!d.fields) return t;
    return { ...d, fields: fieldsEn(d.fields, ["article", "privacyPage", "cookiePage"].includes(d.name!)) } as unknown as SchemaTypeDefinition;
  });
}
