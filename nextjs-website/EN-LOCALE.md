# Versione inglese — come funziona e come si pubblica

Branch: `en-locale` (da `main`). **Non fare merge né deploy senza revisione.**

## Struttura degli URL
- Italiano: senza prefisso, come oggi (`/camere/suite`).
- Inglese: sotto `/en`, **stessi slug** (`/en/camere/suite`).
- `proxy.ts` riscrive internamente l'italiano a `/it/...` (l'URL nel browser non cambia) e rimanda `/it/...` agli indirizzi senza prefisso.
  `/studio`, `/api` e i file con estensione (robots.txt, sitemap.xml, immagini) non passano dal proxy.
- Le pagine stanno in `app/[lang]/...`; lo Studio in `app/(studio)/studio` con un suo layout radice.

## Testi inglesi in Sanity (stesso documento)
- Ogni campo di testo ha un gemello `<nome>_en` subito dopo l'originale (`title` → `title_en`, `seo.description` → `seo.description_en`, `alt` delle foto → `alt_en`, ...). Lo schema li aggiunge in automatico (`sanity/schemaTypes/english.ts`): per un nuovo campo basta definirlo come sempre.
- In `/en` il sito usa il campo `_en` se compilato, altrimenti l'italiano. Link, slug, date e foto sono comuni.
- Gli articoli hanno anche `body_en` (copia del corpo con gli stessi blocchi).

### Quando esiste una pagina `/en/...`
Solo quando i suoi testi inglesi sono **pubblicati** in Sanity; altrimenti risponde 404. Non esistono mai pagine inglesi con testo italiano.

| Contenuto | Condizione |
|---|---|
| Pagine (Home, Il Palazzo, La Storia, Camere, Servizi, Experience, Journal, Contatti) | `seo.title_en` compilato |
| Suite | `seo.title_en` compilato (le suite 3 e 4 incomplete restano solo italiane) |
| Articoli | `title_en` e `body_en` compilati |

Per pubblicare una pagina in inglese: compila tutti i campi `_en` della pagina, **per ultimo** `seo.title_en` (e `seo.description_en`), poi Publish.
Controlla anche che i link dentro le sezioni (es. le card delle suite) puntino a pagine che hanno già la versione inglese.

## SEO bilingue (si attiva da sola, pagina per pagina)
- `<html lang>` segue la lingua; `og:locale` `it_IT` / `en_GB`; `inLanguage` nello Schema `it-IT` / `en-GB`.
- Canonical di ogni pagina sulla propria lingua (solo sul dominio definitivo con `SEO_INDEXABLE=true`, come prima).
- hreflang `it`, `en`, `x-default` (= italiano) **solo** per le pagine che esistono in entrambe le lingue.
- Sitemap: le coppie IT/EN con `alternates`; le pagine solo italiane restano come prima.
- Staging `netlify.app`: resta `noindex` e `Disallow: /` per entrambe le lingue.
- Il selettore di lingua compare solo se esiste almeno la home inglese.

## Slug Suite Deluxe
`family-suite` → `suite-deluxe` in `content/*.ts`, con redirect permanente `/camere/family-suite` → `/camere/suite-deluxe` (anche sotto `/en`) in `next.config.ts`.
**I dati su Sanity vanno aggiornati con lo script** (**subito dopo** il deploy di questo branch; finché lo slug su Sanity non cambia, il redirect porta a un 404. Dopo `--apply` aggiorna la cache con il webhook o con "Clear cache and deploy"):

```
cd nextjs-website
npx -y tsx --env-file=.env.local scripts/slug-suite-deluxe.mts          # anteprima, non scrive nulla
npx -y tsx --env-file=.env.local scripts/slug-suite-deluxe.mts --apply  # copia in scripts/backup/, poi applica
```
Cambia solo lo slug della suite e i link interni; elenca i testi che contengono ancora "Family Suite" per rivederli a mano.

## Da verificare (non è stato possibile fare il build in questo ambiente)
1. `npm ci && npm run lint && npx tsc --noEmit && npm run build` — rigenera i tipi delle rotte (`LayoutProps`/`PageProps`) per la nuova struttura `app/[lang]`.
2. Deploy preview Netlify: il plugin `@netlify/plugin-nextjs` deve gestire `proxy.ts` (riscrittura `/` → `/it`). Prova `/`, `/camere`, `/camere/suite`, `/it/camere` (→ 308 a `/camere`), `/studio`, `/api/revalidate`, `/robots.txt`, `/sitemap.xml`.
3. Redirect `/camere/family-suite` → `/camere/suite-deluxe`.
4. Con testi EN di prova su una pagina: `/en/...` risponde 200 e compare il selettore; senza testi risponde 404. Dopo la pubblicazione la pagina deve comparire senza redeploy (webhook di revalidazione attivo).
5. Produzione simulata (host `www.palazzogualbes.it` + `SEO_INDEXABLE=true`): canonical, hreflang reciproci, sitemap e `inLanguage` di una pagina con coppia IT/EN.
6. Studio: i campi `_en` compaiono accanto agli italiani, nessuna foto richiede più l'alt in inglese.
7. Widget Beddy e link di prenotazione in `/en` (`lang=en`); `/camere/family-suite` e link interni in `/en/...`.

## Ancora aperto
- Testo del consenso privacy in inglese (`lib/i18n.ts`, `TODO(legale)`): da approvare.
- Il form Contatti continua a mostrare il successo senza inviare nulla (task separato).
- Pagine di errore: un URL sconosciuto mostra la pagina 404 predefinita di Next, senza header/footer (come prima per le rotte inesistenti).
