// Logica dell'API Contatti, indipendente da Next: la route (app/api/contact/route.ts) passa le dipendenze reali,
// i test automatici passano un trasporto SMTP finto, il contesto e l'orologio.
import type { Transporter, SendMailOptions } from "nodemailer";
import type SMTPTransport from "nodemailer/lib/smtp-transport";
import { BodyTooLargeError, isJsonContentType, json, readTextCapped } from "@/lib/http";
import { deliveryDecision, isSameOrigin } from "./delivery-gate";
import type { LocalLimiter } from "./rate-limit";
import { isEmail, MAX_BODY_BYTES, validateContact, type ContactInput } from "./validate";

export const SEND_TIMEOUT_MS = 25_000;

export type ContactDeps = {
  /** contesto Netlify del deploy, fissato durante la build (mai dalla richiesta) */
  deployContext: string | undefined;
  env: Record<string, string | undefined>;
  createTransport: (options: SMTPTransport.Options) => Pick<Transporter<SMTPTransport.SentMessageInfo>, "sendMail">;
  limiter: LocalLimiter;
  now?: () => number;
  /** solo codici d'errore, mai dati del visitatore né credenziali */
  log?: (msg: string, code?: string) => void;
  sendTimeoutMs?: number;
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const addr = (a: unknown) => (typeof a === "string" ? a : (a as { address?: string } | null)?.address ?? "").trim().toLowerCase();

/** opzioni SMTP: solo connessioni cifrate e verificate (465 TLS implicito, 587 STARTTLS obbligatorio) */
export function smtpOptions(env: Record<string, string | undefined>): SMTPTransport.Options | null {
  const user = env.SMTP_USER?.trim();
  const pass = env.SMTP_PASS;
  if (!user || !pass || !isEmail(user)) return null;
  const host = env.SMTP_HOST?.trim() || "smtps.aruba.it";
  const port = env.SMTP_PORT ? Number(env.SMTP_PORT) : 465;
  if (port !== 465 && port !== 587) return null;
  return {
    host,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    ignoreTLS: false,
    tls: { minVersion: "TLSv1.2", rejectUnauthorized: true, servername: host },
    auth: { user, pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  };
}

export function buildMessage(d: ContactInput, from: string, to: string): SendMailOptions {
  const rows: [string, string][] = [
    ["Nome e cognome", d.nome],
    ["Email", d.email],
    ["Telefono", d.tel || "—"],
    ["Appartamento", d.apt || "—"],
    ["Arrivo", d.arrivo || "—"],
    ["Partenza", d.partenza || "—"],
    ["Ospiti", String(d.ospiti)],
    ["Motivo del viaggio", d.motivo || "—"],
    ["Lingua del sito", d.lang === "en" ? "Inglese" : "Italiano"],
    ["Consenso privacy", "Sì (spuntato nel form)"],
  ];
  const text = `${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nMessaggio:\n${d.msg || "—"}\n`;
  const html =
    `<table cellpadding="6" style="border-collapse:collapse;font:14px/1.4 sans-serif">${rows
      .map(([k, v]) => `<tr><td style="color:#666">${esc(k)}</td><td><strong>${esc(v)}</strong></td></tr>`)
      .join("")}</table><p style="font:14px/1.5 sans-serif;white-space:pre-wrap"><strong>Messaggio</strong>\n${esc(d.msg || "—")}</p>`;
  return {
    from: { name: "Sito Palazzo Gualbes", address: from }, // Aruba accetta come mittente solo la casella autenticata
    to,
    replyTo: { name: d.nome, address: d.email },
    subject: `Richiesta dal sito: ${d.nome}${d.apt ? ` · ${d.apt}` : ""}`.slice(0, 200),
    text,
    html,
  };
}

class TimeoutError extends Error {}
const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new TimeoutError()), ms);
    p.then((v) => (clearTimeout(t), resolve(v)), (e) => (clearTimeout(t), reject(e)));
  });

export function createContactHandler(deps: ContactDeps) {
  const log = deps.log ?? ((msg: string, code = "") => console.error(`[contact] ${msg}`, code));
  const now = deps.now ?? Date.now;

  return async function POST(req: Request): Promise<Response> {
    // 1. solo dalla pagina del sito stesso (niente invii da altri siti o script senza Origin)
    if (!isSameOrigin(req)) return json({ error: "cross_origin" }, 403);
    // 2. tipo e dimensione del corpo verificati PRIMA di interpretare il JSON
    if (!isJsonContentType(req)) return json({ error: "unsupported_media_type" }, 415);
    let raw: unknown;
    try {
      raw = JSON.parse(await readTextCapped(req, MAX_BODY_BYTES));
    } catch (e) {
      if (e instanceof BodyTooLargeError) return json({ error: "too_large" }, 413);
      return json({ error: "invalid", fields: [] }, 400);
    }
    // 3. schema, campo trappola, tempo di compilazione
    const v = validateContact(raw, now());
    if (!v.ok) return v.error === "too_fast" ? json({ error: "too_fast" }, 400) : json({ error: "invalid", fields: v.fields }, 400);

    // 4. limite locale di riserva (il limite distribuito è applicato prima, dalla piattaforma Netlify)
    const ip = req.headers.get("x-nf-client-connection-ip")?.trim() || "unknown";
    if (deps.limiter.hit(ip, now())) return json({ error: "rate_limited" }, 429, { "retry-after": "600" });

    // 5. email vera solo dal deploy di produzione sul dominio canonico
    const gate = deliveryDecision(deps.deployContext, req.headers.get("host"));
    if (!gate.allowed) {
      log("invio disattivato fuori dal dominio di produzione", gate.reason);
      return json({ error: "delivery_disabled" }, 503);
    }

    const options = smtpOptions(deps.env);
    const to = (deps.env.CONTACT_TO?.trim() || deps.env.SMTP_USER?.trim()) ?? "";
    if (!options || !isEmail(to)) {
      log("SMTP non configurato");
      return json({ error: "not_configured" }, 503);
    }

    try {
      const transporter = deps.createTransport(options);
      const info = await withTimeout(
        transporter.sendMail(buildMessage(v.data, (options.auth as { user: string }).user, to)),
        deps.sendTimeoutMs ?? SEND_TIMEOUT_MS,
      );
      // conferma solo se il server SMTP ha accettato proprio il destinatario previsto e non ne ha rifiutato nessuno
      const accepted = (info?.accepted ?? []).map(addr);
      const rejected = info?.rejected ?? [];
      if (!accepted.includes(to.toLowerCase()) || rejected.length > 0) {
        log("destinatario non accettato dal server SMTP", String(info?.response ?? "").slice(0, 3));
        return json({ error: "send_failed" }, 502);
      }
    } catch (e) {
      if (e instanceof TimeoutError) {
        log("invio SMTP scaduto");
        return json({ error: "send_timeout" }, 504);
      }
      const err = e as { code?: unknown; responseCode?: unknown };
      log("invio SMTP fallito", `${typeof err.code === "string" ? err.code : ""} ${typeof err.responseCode === "number" ? err.responseCode : ""}`.trim());
      return json({ error: "send_failed" }, 502);
    }
    return json({ ok: true });
  };
}
