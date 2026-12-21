import { isCanonicalHost, normalizeHost } from "@/lib/seo-gate";

// Chi può far partire un'email vera.
//
// Il dominio definitivo (www.palazzogualbes.it) e l'alias pubblico di staging (palazzogualbes.netlify.app)
// servono lo STESSO deploy di produzione: il contesto Netlify da solo non basta a distinguerli.
// Per questo servono entrambe le condizioni:
//   1. deployContext === "production": il contesto Netlify del deploy, letto durante la build dalla variabile
//      CONTEXT impostata dalla piattaforma e scritto nel bundle del server (next.config.ts → NETLIFY_BUILD_CONTEXT).
//      Non arriva dalla richiesta: un visitatore non può cambiarlo. Deploy preview, branch deploy, build locali
//      e `next dev` hanno un altro valore (o nessuno) → niente invio.
//   2. host della richiesta ESATTAMENTE www.palazzogualbes.it (isCanonicalHost: al massimo ":443", nessun'altra porta,
//      suffisso, punto finale o elenco). Su Netlify l'host è la chiave con cui il CDN sceglie sito e deploy:
//      una richiesta con Host www.palazzogualbes.it arriva solo al deploy pubblicato del sito a cui il dominio
//      è collegato. L'alias .netlify.app, i permalink dei deploy (<id>--palazzogualbes.netlify.app), le anteprime
//      e i branch deploy hanno host diversi → niente invio.
// In ogni altro caso il server risponde 503 "delivery_disabled" e il form mostra l'errore (mai una finta conferma).
// Si legge solo l'header Host (quello con cui il CDN ha instradato la richiesta), non X-Forwarded-Host o altri header
// impostabili dal client. Se il contesto non è "production" l'host non conta: deploy preview e branch deploy non
// inviano MAI, qualunque host dichiarino.

export type DeliveryDecision = { allowed: true } | { allowed: false; reason: "context" | "host" };

export function deliveryDecision(deployContext: string | undefined, host: string | null | undefined): DeliveryDecision {
  if (deployContext !== "production") return { allowed: false, reason: "context" };
  if (!isCanonicalHost(host)) return { allowed: false, reason: "host" };
  return { allowed: true };
}

/**
 * DIFESA IN PROFONDITÀ, NON AUTENTICAZIONE. Origin e Sec-Fetch-Site li imposta il browser e bloccano l'invio del form
 * da pagine di altri siti (CSRF), ma uno script fuori dal browser può scriverli a piacere: non provano chi sta inviando.
 * Lo stesso vale per il campo trappola e il tempo di compilazione (lib/contact/validate.ts): fermano i bot ingenui,
 * non un attaccante deciso. Le protezioni vere contro l'abuso sono il limite di richieste distribuito di Netlify,
 * il limite locale di riserva e il cancello di invio qui sopra.
 *
 * Stessa origine: il browser manda sempre Origin sulle POST fatte con fetch; deve coincidere con l'host richiesto.
 * Sec-Fetch-Site, quando presente, deve dire "same-origin". Richieste senza Origin (curl, script) sono rifiutate.
 */
export function isSameOrigin(req: Request): boolean {
  const host = normalizeHost(req.headers.get("host"));
  const rawHost = req.headers.get("host")?.trim().toLowerCase();
  const origin = req.headers.get("origin");
  if (!host || !rawHost || !origin) return false;
  let o: URL;
  try {
    o = new URL(origin);
  } catch {
    return false;
  }
  if (o.host !== rawHost) return false;
  // in produzione solo https; http ammesso solo in locale (netlify dev / next dev)
  const local = host === "localhost" || host === "127.0.0.1";
  if (o.protocol !== "https:" && !(local && o.protocol === "http:")) return false;
  const site = req.headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin") return false;
  return true;
}
