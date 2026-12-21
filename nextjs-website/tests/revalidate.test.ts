import { test } from "node:test";
import assert from "node:assert/strict";
import { encodeSignatureHeader } from "@sanity/webhook";
import { parseBody } from "next-sanity/webhook";
import type { NextRequest } from "next/server";
import { createRevalidateHandler, MAX_WEBHOOK_BYTES, signatureTimestamp, type RevalidateDeps } from "@/lib/revalidate/handler";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { readFileSync } from "node:fs";

const SECRET = "test-only-webhook-secret";

function setup(...args: [secret?: string | undefined, over?: Partial<RevalidateDeps>]) {
  const secret = args.length ? args[0] : SECRET;
  const tags: string[] = [];
  const handler = createRevalidateHandler({
    deployContext: "production",
    secret,
    parseBody: (req, s, wait) => parseBody(req as NextRequest, s, wait), // libreria reale installata
    revalidateTag: (t) => tags.push(t),
    waitForConsistency: false,
    log: () => {},
    ...args[1],
  });
  return { handler, tags };
}

async function signed(body: string, secret = SECRET, headers: Record<string, string> = {}, at = Date.now()) {
  const sig = await encodeSignatureHeader(body, at, secret);
  return new Request("https://palazzogualbes.netlify.app/api/revalidate", {
    method: "POST",
    headers: { "content-type": "application/json", "sanity-webhook-signature": sig, ...headers },
    body,
  });
}
const noStore = (r: Response) => assert.equal(r.headers.get("cache-control"), "no-store");

test("firma valida + tipo noto → invalida solo quel tag", async () => {
  const { handler, tags } = setup();
  const r = await handler(await signed(JSON.stringify({ _type: "suite", _id: "x" })));
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { revalidated: "suite" });
  assert.deepEqual(tags, ["suite"]);
  noStore(r);
});

test("senza segreto configurato → 503 chiuso, nessuna invalidazione", async () => {
  for (const s of [undefined, "", "   "]) {
    const { handler, tags } = setup(s);
    const r = await handler(await signed(JSON.stringify({ _type: "suite" })));
    assert.equal(r.status, 503);
    assert.equal(tags.length, 0);
    noStore(r);
  }
});

test("firma assente, sbagliata, malformata o corpo alterato → 401/400, nessuna invalidazione", async () => {
  const { handler, tags } = setup();
  const body = JSON.stringify({ _type: "article" });
  const none = new Request("https://x/api/revalidate", { method: "POST", headers: { "content-type": "application/json" }, body });
  assert.equal((await handler(none)).status, 401);
  assert.equal((await handler(await signed(body, "wrong-secret"))).status, 401);
  const good = await signed(body);
  const tampered = new Request(good.url, { method: "POST", headers: good.headers, body: JSON.stringify({ _type: "suite" }) });
  assert.equal((await handler(tampered)).status, 401);
  const malformed = new Request("https://x/api/revalidate", { method: "POST", headers: { "content-type": "application/json", "sanity-webhook-signature": "garbage" }, body });
  assert.ok([400, 401].includes((await handler(malformed)).status));
  assert.equal(tags.length, 0);
});

test("validazione deterministica: content-type, dimensione, JSON, _type, tipi non in elenco", async () => {
  const { handler, tags } = setup();
  assert.equal((await handler(await signed(JSON.stringify({ _type: "suite" }), SECRET, { "content-type": "text/plain" }))).status, 415);
  assert.equal((await handler(await signed(JSON.stringify({ _type: "suite", pad: "x".repeat(MAX_WEBHOOK_BYTES) })))).status, 413);
  assert.equal((await handler(await signed("{not json"))).status, 400);
  assert.equal((await handler(await signed("[1,2]"))).status, 400);
  assert.equal((await handler(await signed(JSON.stringify({ _id: "x" })))).status, 400);
  assert.equal((await handler(await signed(JSON.stringify({ _type: 42 })))).status, 400);
  const ignored = await handler(await signed(JSON.stringify({ _type: "sanity.imageAsset" })));
  assert.equal(ignored.status, 200);
  assert.deepEqual(await ignored.json(), { revalidated: null, ignored: true });
  assert.equal(tags.length, 0);
});

test("ogni tag dell'elenco è accettato; l'elenco copre i tag usati in lib/content.ts", async () => {
  const { handler, tags } = setup();
  for (const t of CACHE_TAGS) assert.equal((await handler(await signed(JSON.stringify({ _type: t })))).status, 200);
  assert.deepEqual(tags, [...CACHE_TAGS]);
  // ogni stringa letterale passata come tag in lib/content.ts deve essere nell'elenco
  const src = readFileSync(new URL("../lib/content.ts", import.meta.url), "utf8");
  const literal = [...src.matchAll(/\[("[a-zA-Z]+"(?:,\s*"[a-zA-Z]+")*)\]/g)].flatMap((m) => JSON.parse(`[${m[1]}]`) as string[]);
  const pageTypes = [...src.matchAll(/page<\w+>\("(\w+)"\)/g)].map((m) => m[1]);
  for (const t of [...literal, ...pageTypes]) assert.ok((CACHE_TAGS as readonly string[]).includes(t), `tag ${t} mancante`);
});

test("solo deploy di produzione: preview, branch deploy, locale → 403, nessuna invalidazione", async () => {
  for (const ctx of ["deploy-preview", "branch-deploy", "dev", "", undefined]) {
    const { handler, tags } = setup(SECRET, { deployContext: ctx });
    const r = await handler(await signed(JSON.stringify({ _type: "suite" })));
    assert.equal(r.status, 403, String(ctx));
    noStore(r);
    assert.equal(tags.length, 0);
  }
  // produzione su qualunque dominio (oggi l'alias .netlify.app di staging): invalidazione regolare
  const { handler, tags } = setup();
  assert.equal((await handler(await signed(JSON.stringify({ _type: "homePage" })))).status, 200);
  assert.deepEqual(tags, ["homePage"]);
});

test("anti-replay: firma valida ma più vecchia di 10 min o nel futuro → 401; ritentativi Sanity (≤ ~2 min) accettati", async () => {
  const body = JSON.stringify({ _type: "suite" });
  const now = Date.now();
  const { handler, tags } = setup(SECRET, { now: () => now });
  for (const at of [now - 11 * 60_000, now - 24 * 3600_000, now + 5 * 60_000]) {
    const r = await handler(await signed(body, SECRET, {}, at));
    assert.equal(r.status, 401, String(now - at));
    assert.deepEqual(await r.json(), { error: "signature_expired" });
  }
  assert.equal(tags.length, 0);
  // stessa firma ricevuta di nuovo dopo 30 s e 90 s (come i 2 ritentativi di Sanity): accettata
  for (const delay of [0, 30_000, 90_000, 9 * 60_000]) {
    const r = await setup(SECRET, { now: () => now + delay }).handler(await signed(body, SECRET, {}, now));
    assert.equal(r.status, 200, String(delay));
  }
  // timestamp modificato per "ringiovanire" una firma vecchia: HMAC non valido → 401
  const old = await signed(body, SECRET, {}, now - 60 * 60_000);
  const forged = old.headers.get("sanity-webhook-signature")!.replace(/^t=\d+/, `t=${now}`);
  const r = await handler(new Request(old.url, { method: "POST", headers: { "content-type": "application/json", "sanity-webhook-signature": forged }, body }));
  assert.equal(r.status, 401);
  assert.equal(signatureTimestamp("t=1700000000000,v1=abc"), 1700000000000);
  assert.equal(signatureTimestamp("v1=abc"), null);
});
