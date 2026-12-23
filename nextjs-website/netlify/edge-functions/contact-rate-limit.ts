// Limite di richieste DISTRIBUITO per /api/contact, applicato dalla piattaforma Netlify su tutte le istanze
// (rate limiting "code-based", disponibile su tutti i piani; Pro: fino a 5 regole per progetto).
// Le route API di Next girano dentro la funzione generata dall'adapter, a cui non si può aggiungere un `config`:
// questa edge function, con il suo `path`, porta la regola. Non tocca la richiesta: restituisce undefined e
// Netlify prosegue verso la route di Next. Conteggio per IP + dominio (contatori separati da revalidate).
// Netlify applica il blocco (429) entro ~10 s dal superamento: per questo la route tiene anche un limite locale.
export default function contactRateLimit(): undefined {
  return undefined;
}

export const config = {
  path: "/api/contact",
  rateLimit: {
    windowLimit: 5,
    windowSize: 180, // secondi (massimo consentito da Netlify)
    aggregateBy: ["ip", "domain"],
  },
};
