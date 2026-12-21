// Webhook di Sanity → invalidazione della cache per tipo di documento. Indipendente da Next per i test:
// la route passa parseBody (next-sanity/webhook, verifica la firma con @sanity/webhook) e revalidateTag (next/cache).
import { BodyTooLargeError, isJsonContentType, json, readTextCapped } from "@/lib/http";
import { isCacheTag } from "@/lib/cache-tags";

export const SIGNATURE_HEADER = "sanity-webhook-signature";
export const MAX_WEBHOOK_BYTES = 1024 * 1024; // documenti Sanity completi (articoli lunghi) stanno ampiamente sotto 1 MB

// Finestra di validità della firma. @sanity/webhook firma "t.<corpo>" (t = istante di firma in ms) ma NON controlla
// quanto sia vecchio t: senza questo controllo una richiesta intercettata resterebbe valida per sempre.
// Sanity ritenta 2 volte a 30 s di distanza, con 30 s di timeout per tentativo (~2 min in tutto): 10 minuti coprono
// i ritentativi legittimi (anche se riusassero la firma originale) e l'attesa di consistenza di 3 s.
export const SIGNATURE_MAX_AGE_MS = 10 * 60_000;
export const SIGNATURE_MAX_FUTURE_MS = 2 * 60_000; // tolleranza per orologi non perfettamente allineati
const SIGNATURE_FORMAT = /^t=(\d+)[, ]+v1=([^, ]+)$/; // stesso formato accettato da @sanity/webhook

/** istante di firma (ms) se l'intestazione ha il formato di Sanity, altrimenti null */
export function signatureTimestamp(header: string): number | null {
  const m = SIGNATURE_FORMAT.exec(header.trim());
  if (!m) return null;
  const t = Number(m[1]);
  return Number.isSafeInteger(t) ? t : null;
}

type ParseBody = (req: Request, secret: string, waitForContentLakeEventualConsistency: boolean) =>
  Promise<{ isValidSignature: boolean | null; body: unknown }>;

export type RevalidateDeps = {
  /** contesto Netlify del deploy, fissato durante la build (mai dalla richiesta) */
  deployContext: string | undefined;
  secret: string | undefined;
  parseBody: ParseBody;
  revalidateTag: (tag: string) => void;
  /** attesa di consistenza di Sanity (3 s) prima di invalidare; false solo nei test */
  waitForConsistency?: boolean;
  log?: (msg: string) => void;
  now?: () => number;
};

export function createRevalidateHandler(deps: RevalidateDeps) {
  const log = deps.log ?? ((msg: string) => console.error(`[revalidate] ${msg}`));
  const now = deps.now ?? Date.now;
  return async function POST(req: Request): Promise<Response> {
    // solo il deploy di produzione (qualunque dominio: oggi l'alias .netlify.app, poi www.palazzogualbes.it).
    // Deploy preview e branch deploy non invalidano mai: Sanity non li chiama e una firma catturata non vale lì.
    if (deps.deployContext !== "production") return json({ error: "not_production" }, 403);
    // senza segreto configurato: chiuso, nessuna invalidazione possibile
    const secret = deps.secret?.trim();
    if (!secret) {
      log("SANITY_REVALIDATE_SECRET non configurato");
      return json({ error: "not_configured" }, 503);
    }
    const signature = req.headers.get(SIGNATURE_HEADER);
    if (!signature) return json({ error: "invalid_signature" }, 401);
    // replay: firma fuori finestra → 401 (Sanity tratta i 4xx come non consegnabili e non ritenta).
    // t è coperto dall'HMAC: modificarlo invalida la firma, che viene comunque verificata sotto.
    const t = signatureTimestamp(signature);
    if (t === null) return json({ error: "invalid_signature" }, 401);
    const age = now() - t;
    if (age > SIGNATURE_MAX_AGE_MS || age < -SIGNATURE_MAX_FUTURE_MS) return json({ error: "signature_expired" }, 401);
    if (!isJsonContentType(req)) return json({ error: "unsupported_media_type" }, 415);

    let text: string;
    try {
      text = await readTextCapped(req, MAX_WEBHOOK_BYTES);
    } catch (e) {
      return e instanceof BodyTooLargeError ? json({ error: "too_large" }, 413) : json({ error: "invalid" }, 400);
    }
    if (!text.trim()) return json({ error: "invalid" }, 400);

    // la verifica della firma (HMAC-SHA256 sul corpo esatto) la fa la libreria installata; il JSON viene letto solo dopo
    let parsed: { isValidSignature: boolean | null; body: unknown };
    try {
      const copy = new Request(req.url, { method: "POST", headers: { [SIGNATURE_HEADER]: signature }, body: text });
      parsed = await deps.parseBody(copy, secret, deps.waitForConsistency ?? true);
    } catch {
      // firma valida ma JSON non valido, oppure intestazione firma malformata
      return json({ error: "invalid" }, 400);
    }
    if (parsed.isValidSignature !== true) return json({ error: "invalid_signature" }, 401);

    const body = parsed.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) return json({ error: "invalid" }, 400);
    const type = (body as { _type?: unknown })._type;
    if (typeof type !== "string" || !type) return json({ error: "invalid", field: "_type" }, 400);
    // tipo non usato dal sito (es. asset immagine): nessuna invalidazione, ma 200 per non far ritentare Sanity
    if (!isCacheTag(type)) return json({ revalidated: null, ignored: true });

    deps.revalidateTag(type);
    return json({ revalidated: type });
  };
}
