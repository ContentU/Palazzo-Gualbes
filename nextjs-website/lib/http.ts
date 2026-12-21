// Helper HTTP comuni alle API (contatti, revalidate): nessuna risposta API va mai in cache (CDN o browser).
// Solo Web API standard (Request/Response): nessuna dipendenza da Next, così i test automatici le usano direttamente.

export const NO_STORE = "no-store";

export function json(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": NO_STORE, ...extra },
  });
}

/** 405 con Allow e no-store (Next risponderebbe 405 da solo, ma senza i nostri header) */
export function methodNotAllowed(allow = "POST"): Response {
  return new Response(JSON.stringify({ error: "method_not_allowed" }), {
    status: 405,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": NO_STORE, allow },
  });
}

export const isJsonContentType = (req: Request) =>
  /^application\/json(\s*;|$)/i.test(req.headers.get("content-type")?.trim() ?? "");

export class BodyTooLargeError extends Error {}

/**
 * Legge il corpo come testo senza mai tenerne in memoria più di maxBytes:
 * rifiuta subito un Content-Length dichiarato troppo grande, poi conta i byte reali dello stream
 * (Content-Length può mancare o mentire). Lancia BodyTooLargeError.
 */
export async function readTextCapped(req: Request, maxBytes: number): Promise<string> {
  const declared = req.headers.get("content-length");
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > maxBytes)) throw new BodyTooLargeError();
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new BodyTooLargeError();
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let off = 0;
  for (const c of chunks) {
    all.set(c, off);
    off += c.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(all);
}
