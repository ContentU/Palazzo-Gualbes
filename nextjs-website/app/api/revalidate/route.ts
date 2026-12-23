import { revalidateTag } from "next/cache";
import { connection, type NextRequest } from "next/server";
import { parseBody } from "next-sanity/webhook";
import { methodNotAllowed } from "@/lib/http";
import { createRevalidateHandler } from "@/lib/revalidate/handler";

// Webhook di Sanity: alla pubblicazione invalida la cache del tipo modificato (tag = _type, elenco in lib/cache-tags.ts).
// Solo deploy di produzione (403 altrove); senza SANITY_REVALIDATE_SECRET 503 (chiuso); firma verificata da
// next-sanity/webhook e valida al massimo 10 minuti (anti-replay). Vedi API-SECURITY.md.
const handler = createRevalidateHandler({
  // fissato durante la build da next.config.ts (CONTEXT di Netlify): solo il deploy di produzione invalida
  deployContext: process.env.NETLIFY_BUILD_CONTEXT,
  secret: process.env.SANITY_REVALIDATE_SECRET,
  parseBody: (req, secret, wait) => parseBody(req as NextRequest, secret, wait),
  // expire: 0 → la prossima visita rigenera subito i contenuti (nessun contenuto vecchio servito dopo la pubblicazione)
  revalidateTag: (tag) => revalidateTag(tag, { expire: 0 }),
});

export const POST = (req: Request) => handler(req);

const notAllowed = async () => {
  await connection();
  return methodNotAllowed("POST");
};
export { notAllowed as GET, notAllowed as HEAD, notAllowed as PUT, notAllowed as PATCH, notAllowed as DELETE, notAllowed as OPTIONS };
