// Unico punto che definisce il dominio canonico definitivo e il doppio interruttore di indicizzazione.
// Funzione pura (niente next/headers): la usano lib/seo.ts, il form contatti e i test automatici.

export const CANONICAL_HOST = "www.palazzogualbes.it";
export const PUBLIC_SITE_URL = `https://${CANONICAL_HOST}`;

/** host della richiesta senza porta, minuscolo; undefined se assente */
export const normalizeHost = (host: string | null | undefined) => host?.trim().split(":")[0].toLowerCase() || undefined;

/**
 * Host canonico ESATTO: "www.palazzogualbes.it" (minuscole/maiuscole indifferenti), al massimo con la porta HTTPS
 * standard ":443". Nessun'altra porta, nessun suffisso o prefisso ("www.palazzogualbes.it.evil.com",
 * "x.www.palazzogualbes.it"), nessun punto finale, nessun elenco separato da virgole. Usata dal cancello SEO e da
 * quello di invio email: per entrambi un host dubbio significa "no".
 */
export function isCanonicalHost(host: string | null | undefined): boolean {
  const h = host?.trim().toLowerCase();
  return h === CANONICAL_HOST || h === `${CANONICAL_HOST}:443`;
}

/**
 * Indicizzabile solo con ENTRAMBE le condizioni: SEO_INDEXABLE === "true" (scelta esplicita di rilascio)
 * e richiesta arrivata sul dominio canonico. Gli alias Netlify (palazzogualbes.netlify.app, permalink, anteprime)
 * restano noindex anche con il flag attivo.
 */
export const isIndexable = (seoIndexable: string | undefined, host: string | null | undefined) =>
  seoIndexable === "true" && isCanonicalHost(host);
