import nodemailer from "nodemailer";
import { connection } from "next/server";
import { methodNotAllowed } from "@/lib/http";
import { createContactHandler } from "@/lib/contact/handler";
import { createLocalLimiter } from "@/lib/contact/rate-limit";

// Form Contatti → email via SMTP Aruba. Variabili d'ambiente (Netlify, scope Functions):
//   SMTP_USER (casella completa, es. info@palazzogualbes.it), SMTP_PASS (segreta), facoltative SMTP_HOST (smtps.aruba.it),
//   SMTP_PORT (465 TLS o 587 STARTTLS; altre porte rifiutate), CONTACT_TO (destinatario, default = SMTP_USER).
// L'email parte SOLO dal deploy di produzione sul dominio canonico (vedi lib/contact/delivery-gate.ts e API-SECURITY.md);
// la conferma al visitatore arriva solo dopo che il server SMTP ha accettato il destinatario.
// Limite distribuito: netlify/edge-functions/contact-rate-limit.ts (piattaforma Netlify); qui solo quello locale di riserva.

const handler = createContactHandler({
  // fissato durante la build da next.config.ts (CONTEXT di Netlify): non modificabile dalla richiesta
  deployContext: process.env.NETLIFY_BUILD_CONTEXT,
  env: process.env,
  createTransport: (options) => nodemailer.createTransport(options),
  limiter: createLocalLimiter({ limit: 5, windowMs: 10 * 60_000, maxKeys: 1000 }),
});

export const POST = (req: Request) => handler(req);

// tutti gli altri metodi: 405 con Allow e no-store. connection(): mai prerenderizzate né messe in cache in build
const notAllowed = async () => {
  await connection();
  return methodNotAllowed("POST");
};
export { notAllowed as GET, notAllowed as HEAD, notAllowed as PUT, notAllowed as PATCH, notAllowed as DELETE, notAllowed as OPTIONS };
