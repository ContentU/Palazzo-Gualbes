// Limite LOCALE di riserva, per singola istanza della funzione: NON è un limite globale.
// Il limite distribuito vero è quello della piattaforma Netlify (netlify/edge-functions/contact-rate-limit.ts),
// che conta le richieste su tutte le istanze. Questo serve solo a frenare raffiche che arrivano alla stessa istanza
// nei pochi secondi prima che il limite Netlify entri in vigore. Memoria limitata: al massimo MAX_KEYS indirizzi.

export interface LocalLimiter {
  /** registra un tentativo; true se la chiave ha superato il limite */
  hit(key: string, now?: number): boolean;
  readonly size: number;
}

export function createLocalLimiter({ limit = 5, windowMs = 10 * 60_000, maxKeys = 1000 } = {}): LocalLimiter {
  const hits = new Map<string, number[]>();
  return {
    hit(key, now = Date.now()) {
      const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
      recent.push(now);
      hits.delete(key); // reinserita in coda: la Map resta ordinata dalla meno recente
      hits.set(key, recent.slice(-(limit + 1)));
      if (hits.size > maxKeys) {
        for (const [k, v] of hits) if (v.every((t) => now - t >= windowMs)) hits.delete(k);
        // ancora troppe: via le chiavi usate meno di recente
        for (const k of hits.keys()) {
          if (hits.size <= maxKeys) break;
          hits.delete(k);
        }
      }
      return recent.length > limit;
    },
    get size() {
      return hits.size;
    },
  };
}
