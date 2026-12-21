// Limite distribuito per il webhook /api/revalidate (contatore separato da /api/contact).
// Soglia ampia: una pubblicazione in blocco da Sanity non deve essere bloccata; serve a frenare abusi.
export default function revalidateRateLimit(): undefined {
  return undefined;
}

export const config = {
  path: "/api/revalidate",
  rateLimit: {
    windowLimit: 60,
    windowSize: 60,
    aggregateBy: ["ip", "domain"],
  },
};
