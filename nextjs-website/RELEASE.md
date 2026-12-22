# Palazzo Gualbes — rilascio e verifica dei deploy

## Le cache, dalla build al browser

| Livello | Dove | Cosa contiene | Come si svuota |
|---|---|---|---|
| **Build cache** | Netlify, `.next/cache` ripristinata a ogni build | lavoro di compilazione (Turbopack, immagini) | "Clear cache and deploy site" su Netlify. La cache persistente di Turbopack è **disattivata** (`turbopackFileSystemCacheForBuild: false` in `next.config.ts`): vedi sotto |
| **Dati Sanity** | funzioni `"use cache"` di `lib/content.ts` (`cacheLife("max")` + `cacheTag` per tipo di documento) | risultati delle query GROQ | webhook Sanity → `/api/revalidate` con il `_type` del documento |
| **Pagine (ISR / Next.js)** | Netlify Blobs del deploy (`cache-status: "Next.js"; hit`) | HTML e RSC già renderizzati | stessi tag del webhook; ogni deploy ha il suo spazio, quindi un nuovo deploy riparte pulito |
| **CDN** | `Netlify Durable` e `Netlify Edge` (`cache-status`) | risposte HTTP per URL | invalidate da Netlify a ogni nuovo deploy e dai tag di revalidate |
| **Manifest delle route** | memoria del proxy (`lib/route-guard.ts`) | slug di suite/articoli e pagine tradotte, per i 404 | 60 secondi; se Sanity non risponde resta l'ultimo noto |
| **Sanity CDN** | `apicdn.sanity.io` | usata solo dal manifest del proxy (il sito legge con `useCdn: false`) | pochi secondi dopo la pubblicazione |

## Il deploy che serviva codice vecchio (causa)

È successo due volte sulla PR #4, sempre con lo stesso schema:

| Commit | Funzione rispetto al deploy prima | Asset cambiati | Risultato |
|---|---|---|---|
| 756514e (selettore lingua) | +4 byte | 1 | codice nuovo assente |
| 63d0658 (commit vuoto) | +1.977 byte | 4 | codice nuovo presente |
| baf301b (404) | +890 byte | 3 | codice nuovo presente |
| 9345d12 (JSON-LD) | +65 byte | 1 | codice nuovo assente |

Il codice vecchio usciva anche dal **permalink** del deploy e da richieste mai viste prima (URL con query nuove), dove le cache di runtime e la CDN sono vuote. Quindi il problema stava nel **bundle prodotto dalla build**, non in ISR, Sanity o CDN. L'unica cache che sopravvive da una build all'altra è `.next/cache`. In Next 16 quella cache contiene anche la cache persistente di Turbopack (`turbopackFileSystemCacheForBuild`, attiva di default). Il segnale è una funzione quasi identica con "1 asset changed".

La correzione è circoscritta: viene disattivata **solo** la cache persistente di Turbopack per la build. Le build diventano un po' più lente; le cache di runtime e dei dati restano come sono.

## Procedura di rilascio

1. **Prima del push**, dentro `nextjs-website`, lanciare `npm run lint`, `npm run typecheck` e `npm test`.
2. **Push sul branch della PR.** Netlify crea il deploy della preview.
3. **Controllare il deploy giusto.** Nella pagina del deploy su Netlify, `commit_ref` deve essere il commit appena pushato.
4. **Verificare che il codice sia davvero cambiato.**
   - Messaggio "N assets changed" e dimensione della funzione: un cambio di codice non può valere "1 asset changed" con pochi byte di differenza.
   - Aprire il **permalink** del deploy (`https://<deploy-id>--palazzogualbes.netlify.app`), non l'alias, e controllare la modifica attesa.
   - Se non c'è: su Netlify usare "Retry deploy → Clear cache and deploy". Non serve un commit vuoto.
5. **Lanciare l'audit SEO sulla preview:**
   `npm run seo:audit -- https://deploy-preview-<n>--palazzogualbes.netlify.app`
   Deve dare 0 errori: noindex ovunque, robots chiuso, sitemap vuota, 404 veri, redirect corretti.
6. **Fare il merge su `main`**, solo dopo l'approvazione. Il deploy di produzione ripete i punti 3 e 4.
7. **In produzione**, sul dominio `www.palazzogualbes.it` con `SEO_INDEXABLE=true`:
   `npm run seo:audit -- https://www.palazzogualbes.it --expect production` (aggiungere `--journal` se `SEO_INCLUDE_JOURNAL_ARTICLES=true`).
8. **Contenuti modificati in Sanity:** non serve un deploy, ci pensa il webhook. Se una pagina resta vecchia, controllare il log del webhook prima di ridistribuire.
