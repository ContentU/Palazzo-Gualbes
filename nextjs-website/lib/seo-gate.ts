// Unico punto che definisce il dominio canonico definitivo e il doppio interruttore di indicizzazione.
// Funzione pura (niente next/headers): la usano lib/seo.ts, il form contatti e i test automatici.

export const CANONICAL_HOST = "www.palazzogualbes.it";
export const PUBLIC_SITE_URL = `https://${CANONICAL_HOST}`;

/** host della richiesta senza porta, minuscolo; undefined se assente */
export const normalizeHost = (host: string | null | undefined) => host?.trim().split(":")[0].toLowerCase() || undefined;

/**
 * Indicizzabile solo con ENTRAMBE le condizioni: SEO_INDEXABLE === "true" (scelta esplicita di rilascio)
 * e richiesta arrivata sul dominio canonico. Gli alias Netlify (palazzogualbes.netlify.app, permalink, anteprime)
 * restano noindex anche con il flag attivo.
 */
export const isIndexable = (seoIndexable: string | undefined, host: string | null | undefined) =>
  seoIndexable === "true" && normalizeHost(host) === CANONICAL_HOST;
