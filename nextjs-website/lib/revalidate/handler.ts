// Webhook di Sanity → invalidazione della cache per tipo di documento. Indipendente da Next per i test:
// la route passa parseBody (next-sanity/webhook, verifica la firma con @sanity/webhook) e revalidateTag (next/cache).
import { BodyTooLargeError, isJsonContentType, json, readTextCapped } from "@/lib/http";
import { isCacheTag } from "@/lib/cache-tags";

export const SIGNATURE_HEADER = "sanity-webhook-signature";
export const MAX_WEBHOOK_BYTES = 1024 * 1024; // documenti Sanity completi (articoli lunghi) stanno ampiamente sotto 1 MB

type ParseBody = (req: Request, secret: string, waitForContentLakeEventualConsistency: boolean) =>
  Promise<{ isValidSignature: boolean | null; body: unknown }>;

export type RevalidateDeps = {
  secret: string | undefined;
  parseBody: ParseBody;
  revalidateTag: (tag: string) => void;
  /** attesa di consistenza di Sanity (3 s) prima di invalidare; false solo nei test */
  waitForConsistency?: boolean;
  log?: (msg: string) => void;
};

export function createRevalidateHandler(deps: RevalidateDeps) {
  const log = deps.log ?? ((msg: string) => console.error(`[revalidate] ${msg}`));
  return async function POST(req: Request): Promise<Response> {
    // senza segreto configurato: chiuso, nessuna invalidazione possibile
    const secret = deps.secret?.trim();
    if (!secret) {
      log("SANITY_REVALIDATE_SECRET non configurato");
      return json({ error: "not_configured" }, 503);
    }
    const signature = req.headers.get(SIGNATURE_HEADER);
    if (!signature) return json({ error: "invalid_signature" }, 401);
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
