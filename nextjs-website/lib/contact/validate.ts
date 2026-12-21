// Schema della richiesta del form Contatti: chiavi ammesse, tipi, lunghezze, date di calendario, numeri, consenso,
// campo trappola e tempo di compilazione. Funzione pura (now iniettabile) usata dalla route e dai test.

export const MAX = { nome: 100, email: 200, tel: 40, apt: 120, motivo: 80, msg: 4000 } as const;
export const MAX_BODY_BYTES = 16 * 1024;
export const MIN_FILL_MS = 1500;
export const MAX_FILL_MS = 30 * 24 * 3600_000; // tempo di compilazione finito: oltre 30 giorni il valore non è credibile
const DAY = 86_400_000;

const ALLOWED_KEYS = new Set(["nome", "email", "tel", "apt", "arrivo", "partenza", "ospiti", "motivo", "msg", "website", "lang", "privacy", "t"]);
const EMAIL = /^[^\s@<>"',;:]+@[^\s@<>"',;:]+\.[^\s@<>"',;:]{2,}$/;
const PHONE = /^[+\d\s().-]{6,40}$/;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export type ContactInput = {
  lang: "it" | "en";
  nome: string;
  email: string;
  tel: string;
  apt: string;
  motivo: string;
  msg: string;
  arrivo: string;
  partenza: string;
  ospiti: number;
};

export type ValidationResult =
  | { ok: true; data: ContactInput }
  | { ok: false; error: "invalid"; fields: string[] }
  | { ok: false; error: "too_fast" };

/** "2027-02-30" → null; "2027-03-01" → ms UTC di mezzanotte */
export function parseCalendarDate(s: string): number | null {
  const m = DATE.exec(s);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = Date.UTC(y, mo - 1, d);
  const back = new Date(t);
  return back.getUTCFullYear() === y && back.getUTCMonth() === mo - 1 && back.getUTCDate() === d ? t : null;
}

const isEmail = (s: string) => s.length <= MAX.email && EMAIL.test(s);
export { isEmail };

export function validateContact(raw: unknown, now = Date.now()): ValidationResult {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, error: "invalid", fields: [] };
  const b = raw as Record<string, unknown>;
  if (Object.keys(b).some((k) => !ALLOWED_KEYS.has(k))) return { ok: false, error: "invalid", fields: [] };

  // campo trappola: invisibile alle persone. Compilato → rifiuto (nessuna finta conferma, nessun invio)
  if (b.website !== undefined && (typeof b.website !== "string" || b.website.trim() !== "")) return { ok: false, error: "invalid", fields: [] };
  // tempo di compilazione: numero finito, non troppo breve
  if (typeof b.t !== "number" || !Number.isFinite(b.t) || b.t > MAX_FILL_MS) return { ok: false, error: "invalid", fields: [] };
  if (b.t < MIN_FILL_MS) return { ok: false, error: "too_fast" };

  const invalid: string[] = [];
  // stringhe: se presenti devono essere stringhe e stare nei limiti (niente troncamenti silenziosi)
  const str = (k: keyof typeof MAX | "arrivo" | "partenza", max: number, multiline = false) => {
    const v = b[k];
    if (v === undefined) return "";
    if (typeof v !== "string") {
      invalid.push(k);
      return "";
    }
    const s = multiline ? v.replace(/\r\n?/g, "\n").trim() : v.replace(/[\r\n\t]+/g, " ").trim();
    if (s.length > max) invalid.push(k);
    return s;
  };
  const nome = str("nome", MAX.nome);
  const email = str("email", MAX.email);
  const tel = str("tel", MAX.tel);
  const apt = str("apt", MAX.apt);
  const motivo = str("motivo", MAX.motivo);
  const msg = str("msg", MAX.msg, true);
  const arrivo = str("arrivo", 10);
  const partenza = str("partenza", 10);

  if (b.lang !== undefined && b.lang !== "it" && b.lang !== "en") invalid.push("lang");
  if (nome.length < 2) invalid.push("nome");
  if (!isEmail(email)) invalid.push("email");
  if (b.privacy !== true) invalid.push("privacy");
  if (tel && !PHONE.test(tel)) invalid.push("tel");
  if (typeof b.ospiti !== "number" || !Number.isInteger(b.ospiti) || b.ospiti < 1 || b.ospiti > 20) invalid.push("ospiti");

  // date: vere date di calendario, non nel passato (un giorno di tolleranza per i fusi orari), al massimo 3 anni avanti;
  // partenza dopo l'arrivo e soggiorno di al massimo 365 notti
  const today = Math.floor(now / DAY) * DAY;
  const inRange = (t: number) => t >= today - DAY && t <= today + 3 * 366 * DAY;
  const tIn = arrivo ? parseCalendarDate(arrivo) : null;
  const tOut = partenza ? parseCalendarDate(partenza) : null;
  if (arrivo && (tIn === null || !inRange(tIn))) invalid.push("arrivo");
  if (partenza && (tOut === null || !inRange(tOut))) invalid.push("partenza");
  if (tIn !== null && tOut !== null && (tOut <= tIn || tOut - tIn > 365 * DAY) && !invalid.includes("partenza")) invalid.push("partenza");

  if (invalid.length) return { ok: false, error: "invalid", fields: [...new Set(invalid)] };
  return {
    ok: true,
    data: { lang: b.lang === "en" ? "en" : "it", nome, email, tel, apt, motivo, msg, arrivo, partenza, ospiti: b.ospiti as number },
  };
}
