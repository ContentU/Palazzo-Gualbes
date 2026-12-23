import { test } from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import type SMTPTransport from "nodemailer/lib/smtp-transport";
import { createContactHandler, isDefiniteFailure, type ContactDeps } from "@/lib/contact/handler";
import { createLocalLimiter } from "@/lib/contact/rate-limit";
import { deliveryDecision } from "@/lib/contact/delivery-gate";
import { parseCalendarDate } from "@/lib/contact/validate";
import { methodNotAllowed } from "@/lib/http";
import contactEdge, { config as contactEdgeConfig } from "@/netlify/edge-functions/contact-rate-limit";
import revalidateEdge, { config as revalidateEdgeConfig } from "@/netlify/edge-functions/revalidate-rate-limit";

const CANON = "www.palazzogualbes.it";
const NOW = Date.UTC(2027, 0, 10, 12); // orologio fisso: 10 gennaio 2027
const SMTP_USER = "info@palazzogualbes.it";
const FAKE_PASS = "test-only-not-a-real-password";

type Sent = { options: SMTPTransport.Options; mail: Record<string, unknown> };

function setup(over: Partial<ContactDeps> & { result?: unknown; throws?: unknown; hang?: boolean } = {}) {
  const sent: Sent[] = [];
  const aborted: boolean[] = [];
  const logs: string[] = [];
  const deps: ContactDeps = {
    deployContext: "production",
    env: { SMTP_USER, SMTP_PASS: FAKE_PASS },
    limiter: createLocalLimiter({ limit: 5, windowMs: 600_000 }),
    now: () => NOW,
    log: (m, c) => logs.push(`${m} ${c ?? ""}`),
    sendTimeoutMs: 50,
    createTransport: (options) => ({
      sendMail: (async (mail: Record<string, unknown>) => {
        sent.push({ options, mail });
        if (over.hang) {
          // come nodemailer: l'AbortSignal chiude la connessione e fa fallire sendMail
          const signal = mail.signal as AbortSignal | undefined;
          return new Promise((_, reject) => signal?.addEventListener("abort", () => (aborted.push(true), reject(Object.assign(new Error("aborted"), { code: "EABORT" })))));
        }
        if (over.throws) throw over.throws;
        return over.result ?? { accepted: [String(mail.to)], rejected: [], response: "250 OK" };
      }) as never,
    }),
    ...over,
  };
  return { handler: createContactHandler(deps), sent, logs, aborted };
}

const valid = (o: Record<string, unknown> = {}) => ({
  nome: "Mario Rossi", email: "mario@example.com", tel: "+39 070 123456", apt: "Suite Deluxe", arrivo: "2027-03-01",
  partenza: "2027-03-05", ospiti: 2, motivo: "Vacanza", msg: "Buongiorno,\nvorremmo informazioni.", website: "", lang: "it",
  privacy: true, t: 8000, ...o,
});

function req(body: unknown, { host = CANON as string, origin = `https://${host}` as string, type = "application/json", ip = "203.0.113.1", headers = {} as Record<string, string>, method = "POST" } = {}) {
  const h: Record<string, string> = { host, "x-nf-client-connection-ip": ip, ...headers };
  if (origin) h.origin = origin;
  if (type) h["content-type"] = type;
  return new Request(`https://${host}/api/contact`, { method, headers: h, body: typeof body === "string" ? body : JSON.stringify(body) });
}

const noStore = (r: Response) => assert.equal(r.headers.get("cache-control"), "no-store");

test("invio valido su produzione + dominio canonico: SMTP sicuro, conferma solo con destinatario accettato", async () => {
  const { handler, sent } = setup();
  const r = await handler(req(valid()));
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true });
  noStore(r);
  assert.equal(sent.length, 1);
  const o = sent[0].options;
  assert.equal(o.host, "smtps.aruba.it");
  assert.equal(o.port, 465);
  assert.equal(o.secure, true);
  assert.equal((o.tls as { rejectUnauthorized?: boolean }).rejectUnauthorized, true);
  assert.equal((o.tls as { minVersion?: string }).minVersion, "TLSv1.2");
  assert.ok(o.connectionTimeout && o.greetingTimeout && o.socketTimeout);
  assert.equal(sent[0].mail.to, SMTP_USER, "CONTACT_TO assente → SMTP_USER");
  assert.deepEqual((sent[0].mail.from as { address: string }).address, SMTP_USER);
});

test("CONTACT_TO sovrascrive il destinatario; porta 587 richiede STARTTLS; altre porte rifiutate", async () => {
  const a = setup({ env: { SMTP_USER, SMTP_PASS: FAKE_PASS, CONTACT_TO: "booking@palazzogualbes.it", SMTP_PORT: "587" } });
  assert.equal((await a.handler(req(valid()))).status, 200);
  assert.equal(a.sent[0].mail.to, "booking@palazzogualbes.it");
  assert.equal(a.sent[0].options.secure, false);
  assert.equal(a.sent[0].options.requireTLS, true);
  const b = setup({ env: { SMTP_USER, SMTP_PASS: FAKE_PASS, SMTP_PORT: "25" } });
  const r = await b.handler(req(valid()));
  assert.equal(r.status, 503);
  assert.equal(b.sent.length, 0);
});

test("blocco invio: anteprime, branch deploy, build locali, alias staging e permalink → 503, nessuna email", async () => {
  const cases: [string | undefined, string][] = [
    ["deploy-preview", CANON],
    ["branch-deploy", CANON],
    ["dev", CANON],
    ["", CANON],
    [undefined, CANON],
    ["production", "palazzogualbes.netlify.app"],
    ["production", "main--palazzogualbes.netlify.app"],
    ["production", "6b28fe6972b73843fed8c42e--palazzogualbes.netlify.app"],
    ["production", "deploy-preview-1--palazzogualbes.netlify.app"],
    ["production", "palazzogualbes.it"],
  ];
  for (const [ctx, host] of cases) {
    const { handler, sent } = setup({ deployContext: ctx });
    const r = await handler(req(valid(), { host }));
    assert.equal(r.status, 503, `${ctx} ${host}`);
    assert.deepEqual(await r.json(), { error: "delivery_disabled" });
    noStore(r);
    assert.equal(sent.length, 0, `${ctx} ${host}`);
  }
  assert.deepEqual(deliveryDecision("production", "WWW.PalazzoGualbes.it:443"), { allowed: true });
});

test("richieste da altra origine o senza Origin → 403", async () => {
  const { handler, sent } = setup();
  for (const opts of [
    { origin: "" },
    { origin: "https://evil.example" },
    { origin: `http://${CANON}` },
    { origin: "null" },
    { headers: { "sec-fetch-site": "cross-site" } },
  ]) {
    const r = await handler(req(valid(), opts));
    assert.equal(r.status, 403, JSON.stringify(opts));
    noStore(r);
  }
  assert.equal(sent.length, 0);
});

test("content-type e dimensione verificati prima del JSON", async () => {
  const { handler } = setup();
  assert.equal((await handler(req(valid(), { type: "text/plain" }))).status, 415);
  assert.equal((await handler(req(valid(), { type: "" }))).status, 415);
  assert.equal((await handler(req(valid(), { type: "application/json; charset=utf-8" }))).status, 200);
  const big = JSON.stringify(valid({ msg: "x".repeat(20_000) }));
  assert.equal((await handler(req(big))).status, 413);
  // stream senza Content-Length (chunked): conteggio dei byte reali
  const stream = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(big)); c.close(); } });
  const chunked = new Request(`https://${CANON}/api/contact`, {
    method: "POST", body: stream, duplex: "half",
    headers: { host: CANON, origin: `https://${CANON}`, "content-type": "application/json" },
  } as RequestInit);
  const r = await handler(chunked);
  assert.equal(r.status, 413);
  noStore(r);
});

test("schema: JSON non valido, non-oggetto, chiavi sconosciute, tipi sbagliati", async () => {
  const { handler, sent } = setup();
  for (const body of ["{", "[]", "null", "42", JSON.stringify(valid({ extra: 1 })), JSON.stringify(valid({ nome: ["a"] }))]) {
    const r = await handler(req(body));
    assert.equal(r.status, 400, body.slice(0, 40));
    noStore(r);
  }
  assert.equal(sent.length, 0);
});

test("campo trappola e tempo di compilazione: nessuna finta conferma", async () => {
  const { handler, sent } = setup();
  const honey = await handler(req(valid({ website: "http://spam" })));
  assert.equal(honey.status, 400);
  assert.notEqual((await honey.json()).ok, true);
  assert.equal((await handler(req(valid({ t: 200 })))).status, 400);
  assert.equal((await handler(req(valid({ t: "8000" })))).status, 400);
  assert.equal((await handler(req(valid({ t: 1e15 })))).status, 400);
  assert.equal((await handler(req(valid({ t: undefined })))).status, 400);
  assert.equal(sent.length, 0);
});

test("campi: lunghezze, email, telefono, ospiti, consenso, date di calendario", async () => {
  const { handler } = setup();
  const fields = async (o: Record<string, unknown>) => {
    const r = await handler(req(valid(o), { ip: `198.51.100.${Math.floor(Math.random() * 250)}` }));
    assert.equal(r.status, 400, JSON.stringify(o));
    return (await r.json()).fields as string[];
  };
  assert.deepEqual(await fields({ nome: "x".repeat(101) }), ["nome"]);
  assert.deepEqual(await fields({ msg: "x".repeat(4001) }), ["msg"]);
  assert.deepEqual(await fields({ email: "non-email" }), ["email"]);
  assert.deepEqual(await fields({ tel: "abc" }), ["tel"]);
  assert.deepEqual(await fields({ ospiti: 0 }), ["ospiti"]);
  assert.deepEqual(await fields({ ospiti: 2.5 }), ["ospiti"]);
  assert.deepEqual(await fields({ ospiti: "2" }), ["ospiti"]);
  assert.deepEqual(await fields({ privacy: false }), ["privacy"]);
  assert.deepEqual(await fields({ privacy: "true" }), ["privacy"]);
  assert.deepEqual(await fields({ lang: "fr" }), ["lang"]);
  assert.deepEqual(await fields({ arrivo: "2027-02-30" }), ["arrivo"]);
  assert.deepEqual(await fields({ arrivo: "2026-12-01" }), ["arrivo"]); // nel passato
  assert.deepEqual(await fields({ arrivo: "2035-01-01", partenza: "" }), ["arrivo"]); // oltre 3 anni
  assert.deepEqual(await fields({ partenza: "2027-03-01" }), ["partenza"]); // uguale all'arrivo
  assert.deepEqual(await fields({ partenza: "2027-02-20" }), ["partenza"]); // prima dell'arrivo
  assert.deepEqual(await fields({ arrivo: "2027-01-15", partenza: "2028-02-01" }), ["partenza"]); // oltre 365 notti
  assert.equal(parseCalendarDate("2028-02-29") !== null, true);
  assert.equal(parseCalendarDate("2027-02-29"), null);
  // campi facoltativi vuoti: valido
  const ok = await handler(req(valid({ tel: "", apt: "", arrivo: "", partenza: "", msg: "" }), { ip: "192.0.2.77" }));
  assert.equal(ok.status, 200);
});

test("limite locale di riserva: 6ª richiesta dallo stesso IP → 429; memoria limitata", async () => {
  const { handler, sent } = setup({ deployContext: "deploy-preview" }); // niente invii veri
  const codes = [];
  for (let i = 0; i < 6; i++) codes.push((await handler(req(valid(), { ip: "203.0.113.9" }))).status);
  assert.deepEqual(codes, [503, 503, 503, 503, 503, 429]);
  const r = await handler(req(valid(), { ip: "203.0.113.10" }));
  assert.equal(r.status, 503, "altro IP non bloccato");
  assert.equal(sent.length, 0);
  const lim = createLocalLimiter({ limit: 1, windowMs: 1000, maxKeys: 50 });
  for (let i = 0; i < 500; i++) lim.hit(`k${i}`, 0);
  assert.ok(lim.size <= 50);
  assert.equal(lim.hit("x", 0), false);
  assert.equal(lim.hit("x", 1), true);
  assert.equal(lim.hit("x", 5000), false, "finestra scaduta");
});

test("esito SMTP: destinatario non accettato, rifiutati, errore, timeout → mai successo", async () => {
  for (const [over, status] of [
    [{ result: { accepted: [], rejected: [SMTP_USER] } }, 502],
    [{ result: { accepted: [SMTP_USER], rejected: ["other@example.com"] } }, 502],
    [{ result: { accepted: ["someone-else@example.com"], rejected: [] } }, 502],
    [{ result: undefined, throws: Object.assign(new Error("auth"), { code: "EAUTH", responseCode: 535 }) }, 502],
    [{ hang: true }, 504],
  ] as const) {
    const { handler, logs } = setup(over as never);
    const r = await handler(req(valid()));
    assert.equal(r.status, status, JSON.stringify(over));
    assert.notEqual((await r.json()).ok, true);
    noStore(r);
    // nei log nessun dato del visitatore né credenziale
    for (const l of logs) for (const secret of ["mario@example.com", "Mario", FAKE_PASS, "070 123456"]) assert.ok(!l.includes(secret), l);
  }
  // destinatario accettato come oggetto indirizzo, maiuscole diverse
  const { handler } = setup({ result: { accepted: [{ address: "INFO@palazzogualbes.it", name: "" }], rejected: [] } });
  assert.equal((await handler(req(valid()))).status, 200);
});

test("SMTP non configurato → 503, nessun tentativo", async () => {
  for (const env of [{ SMTP_USER }, { SMTP_PASS: FAKE_PASS }, { SMTP_USER: "not-an-email", SMTP_PASS: FAKE_PASS }, { SMTP_USER, SMTP_PASS: FAKE_PASS, CONTACT_TO: "bad" }]) {
    const { handler, sent } = setup({ env });
    const r = await handler(req(valid()));
    assert.equal(r.status, 503);
    assert.equal(sent.length, 0);
  }
});

test("405 con Allow: POST e no-store", async () => {
  const r = methodNotAllowed("POST");
  assert.equal(r.status, 405);
  assert.equal(r.headers.get("allow"), "POST");
  noStore(r);
});

test("regole di rate limiting Netlify: percorsi esatti, contatori separati, parametri validi", () => {
  assert.equal(contactEdge(), undefined, "la edge function non modifica la richiesta");
  assert.equal(revalidateEdge(), undefined);
  assert.equal(contactEdgeConfig.path, "/api/contact");
  assert.equal(revalidateEdgeConfig.path, "/api/revalidate");
  for (const c of [contactEdgeConfig, revalidateEdgeConfig]) {
    assert.ok(c.rateLimit.windowSize > 0 && c.rateLimit.windowSize <= 180);
    assert.ok(Number.isInteger(c.rateLimit.windowLimit) && c.rateLimit.windowLimit > 0);
    assert.deepEqual(c.rateLimit.aggregateBy, ["ip", "domain"]);
  }
  assert.equal(contactEdgeConfig.rateLimit.windowLimit, 5);
});

test("host esatto: niente porte diverse da 443, suffissi, prefissi, punto finale o elenchi", async () => {
  for (const host of [
    "www.palazzogualbes.it:8443", "www.palazzogualbes.it:80", "www.palazzogualbes.it:", "www.palazzogualbes.it.",
    "www.palazzogualbes.it.evil.example", "evil-www.palazzogualbes.it", "x.www.palazzogualbes.it",
    "www.palazzogualbes.it, evil.example", "www.palazzogualbes.it@evil.example", "", " ",
  ]) {
    assert.deepEqual(deliveryDecision("production", host), { allowed: false, reason: "host" }, host);
  }
  assert.deepEqual(deliveryDecision("production", " www.palazzogualbes.it "), { allowed: true });
  // contesto non di produzione: bloccato qualunque host
  assert.deepEqual(deliveryDecision("deploy-preview", CANON), { allowed: false, reason: "context" });
  // X-Forwarded-Host inventato dal client non apre l'invio dall'alias di staging
  const { handler, sent } = setup();
  const r = await handler(req(valid(), { host: "palazzogualbes.netlify.app", headers: { "x-forwarded-host": CANON } }));
  assert.equal(r.status, 503);
  assert.equal(sent.length, 0);
});

test("timeout SMTP: connessione annullata, esito INCERTO (504 send_uncertain), un solo tentativo", async () => {
  const { handler, sent, aborted, logs } = setup({ hang: true });
  const r = await handler(req(valid()));
  assert.equal(r.status, 504);
  assert.deepEqual(await r.json(), { error: "send_uncertain" });
  noStore(r);
  assert.equal(sent.length, 1, "nessun nuovo tentativo automatico");
  assert.deepEqual(aborted, [true], "AbortSignal passato a sendMail e attivato");
  assert.ok(logs.some((l) => l.includes("incerto") && l.includes("TIMEOUT")));
});

test("errori SMTP: rifiuto certo → 502 send_failed; errore a metà trasmissione → 504 send_uncertain", async () => {
  const definite = [
    { code: "EAUTH", responseCode: 535 },
    { code: "EENVELOPE", responseCode: 550, command: "RCPT TO" },
    { code: "EMESSAGE", responseCode: 554, command: "DATA" },
    { code: "ETLS" },
    { code: "ECONNECTION", command: "CONN" },
    { code: "ETIMEDOUT", command: "CONN" },
  ];
  const uncertain = [{ code: "ETIMEDOUT" }, { code: "ESOCKET", command: "DATA" }, { code: "ECONNECTION" }, { code: "EABORT" }, {}, "boom"];
  for (const e of definite) {
    assert.equal(isDefiniteFailure(Object.assign(new Error("x"), e)), true, JSON.stringify(e));
    const { handler } = setup({ throws: Object.assign(new Error("x"), e) });
    const r = await handler(req(valid()));
    assert.equal(r.status, 502, JSON.stringify(e));
    assert.deepEqual(await r.json(), { error: "send_failed" });
  }
  for (const e of uncertain) {
    const err = typeof e === "string" ? e : Object.assign(new Error("x"), e);
    assert.equal(isDefiniteFailure(err), false, JSON.stringify(e));
    const { handler } = setup({ throws: err });
    const r = await handler(req(valid()));
    assert.equal(r.status, 504, JSON.stringify(e));
    assert.deepEqual(await r.json(), { error: "send_uncertain" });
  }
});

test("form: i campi segnalati dal server corrispondono agli input; esito incerto ha un messaggio IT/EN dedicato", async () => {
  const src = readFileSync(new URL("../components/sections/ContactForm.tsx", import.meta.url), "utf8");
  const map = JSON.parse(`{${/const FIELD_ID: Record<string, string> = \{([^}]*)\}/.exec(src)![1].replace(/(\w+):/g, '"$1":').replace(/,\s*$/, "")}}`) as Record<string, string>;
  for (const [field, id] of Object.entries(map)) assert.match(src, new RegExp(`id="${id}"`), `${field} → #${id}`);
  // ogni campo che il server può segnalare ha un input da evidenziare
  const { handler } = setup();
  const reported = new Set<string>();
  for (const o of [{ nome: "" }, { email: "x" }, { tel: "abc" }, { apt: "x".repeat(200) }, { arrivo: "2027-02-30" }, { partenza: "2027-02-01" }, { ospiti: 0 }, { motivo: "x".repeat(100) }, { msg: "x".repeat(5000) }, { privacy: false }]) {
    const r = await handler(req(valid(o), { ip: `198.51.100.${reported.size + 10}` }));
    for (const f of (await r.json()).fields as string[]) reported.add(f);
  }
  for (const f of reported) assert.ok(map[f], `campo ${f} senza input`);
  assert.match(src, /res\.status === 504 \|\| data\?\.error === "send_uncertain"/);
  const i18n = readFileSync(new URL("../lib/i18n.ts", import.meta.url), "utf8");
  assert.equal([...i18n.matchAll(/sendUncertain: "/g)].length, 2, "IT e EN");
});
