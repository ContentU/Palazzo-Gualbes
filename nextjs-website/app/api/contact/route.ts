import { NextResponse, type NextRequest } from "next/server";
import nodemailer from "nodemailer";

// Invio del form Contatti via SMTP Aruba. Variabili d'ambiente (Netlify → Site configuration → Environment variables):
//   SMTP_HOST (default smtps.aruba.it), SMTP_PORT (default 465), SMTP_USER (casella completa, es. info@palazzogualbes.it),
//   SMTP_PASS (password della casella), CONTACT_TO (destinatario, default = SMTP_USER)
// La conferma al visitatore parte SOLO dopo che il server SMTP ha accettato il messaggio.
export const runtime = "nodejs";

const MAX = { nome: 100, email: 200, tel: 40, apt: 120, motivo: 80, msg: 4000 } as const;
const EMAIL = /^[^\s@<>"',;:]+@[^\s@<>"',;:]+\.[^\s@<>"',;:]{2,}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// limite di richieste per IP (a memoria: vale per istanza, serve a frenare gli abusi più banali)
const hits = new Map<string, number[]>();
const LIMIT = 5;
const WINDOW_MS = 10 * 60 * 1000;
function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 500) for (const [k, v] of hits) if (v.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
  return recent.length > LIMIT;
}

const oneLine = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\r\n\t]+/g, " ").trim().slice(0, max) : "");
const multiLine = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r\n?/g, "\n").trim().slice(0, max) : "");
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const bad = (fields: string[]) => NextResponse.json({ error: "invalid", fields }, { status: 400 });

export async function POST(req: NextRequest) {
  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return bad([]);
  }
  if (!b || typeof b !== "object") return bad([]);

  // antispam: campo trappola (invisibile per le persone) e form inviato troppo in fretta
  if (oneLine(b.website, 200)) return NextResponse.json({ ok: true }); // bot: finta conferma, nessun invio
  if (typeof b.t !== "number" || b.t < 1500) return NextResponse.json({ error: "too_fast" }, { status: 400 });

  const ip = req.headers.get("x-nf-client-connection-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (limited(ip)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  const lang = b.lang === "en" ? "en" : "it";
  const nome = oneLine(b.nome, MAX.nome);
  const email = oneLine(b.email, MAX.email);
  const tel = oneLine(b.tel, MAX.tel);
  const apt = oneLine(b.apt, MAX.apt);
  const motivo = oneLine(b.motivo, MAX.motivo);
  const msg = multiLine(b.msg, MAX.msg);
  const arrivo = oneLine(b.arrivo, 10);
  const partenza = oneLine(b.partenza, 10);
  const ospiti = Number(b.ospiti);

  const invalid: string[] = [];
  if (nome.length < 2) invalid.push("nome");
  if (!EMAIL.test(email)) invalid.push("email");
  if (b.privacy !== true) invalid.push("privacy");
  if (tel && !/^[+\d\s().-]{6,40}$/.test(tel)) invalid.push("tel");
  if (arrivo && !DATE.test(arrivo)) invalid.push("arrivo");
  if (partenza && !DATE.test(partenza)) invalid.push("partenza");
  if (arrivo && partenza && DATE.test(arrivo) && DATE.test(partenza) && partenza < arrivo) invalid.push("partenza");
  if (!Number.isInteger(ospiti) || ospiti < 1 || ospiti > 20) invalid.push("ospiti");
  if (invalid.length) return bad(invalid);

  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!user || !pass) {
    console.error("[contact] SMTP_USER / SMTP_PASS non configurati");
    return NextResponse.json({ error: "not_configured" }, { status: 500 });
  }
  const port = Number(process.env.SMTP_PORT ?? 465);

  const rows: [string, string][] = [
    ["Nome e cognome", nome],
    ["Email", email],
    ["Telefono", tel || "—"],
    ["Appartamento", apt || "—"],
    ["Arrivo", arrivo || "—"],
    ["Partenza", partenza || "—"],
    ["Ospiti", String(ospiti)],
    ["Motivo del viaggio", motivo || "—"],
    ["Lingua del sito", lang === "en" ? "Inglese" : "Italiano"],
    ["Consenso privacy", "Sì (spuntato nel form)"],
  ];
  const text = `${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nMessaggio:\n${msg || "—"}\n`;
  const html =
    `<table cellpadding="6" style="border-collapse:collapse;font:14px/1.4 sans-serif">${rows
      .map(([k, v]) => `<tr><td style="color:#666">${esc(k)}</td><td><strong>${esc(v)}</strong></td></tr>`)
      .join("")}</table><p style="font:14px/1.5 sans-serif;white-space:pre-wrap"><strong>Messaggio</strong>\n${esc(msg || "—")}</p>`;

  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST ?? "smtps.aruba.it",
      port,
      secure: port === 465,
      auth: { user, pass },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
    await transporter.sendMail({
      from: { name: "Sito Palazzo Gualbes", address: user }, // Aruba accetta come mittente solo la casella autenticata
      to: process.env.CONTACT_TO ?? user,
      replyTo: { name: nome, address: email },
      subject: `Richiesta dal sito: ${nome}${apt ? ` · ${apt}` : ""}`.slice(0, 200),
      text,
      html,
    });
  } catch (e) {
    // niente dati del visitatore nei log: solo il tipo di errore
    const err = e as { code?: string; responseCode?: number };
    console.error("[contact] invio SMTP fallito", err.code ?? "", err.responseCode ?? "");
    return NextResponse.json({ error: "send_failed" }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
